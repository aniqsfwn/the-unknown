import sqlite3

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from twenty import accounts
from twenty import first_run
from twenty import game
from twenty import investigation
from twenty import leaderboard
from twenty import llm
from twenty import localweb
from twenty import mailer
from twenty import settings
from twenty import warden
from twenty.db import Database
from twenty.rules import MAX_LINE, BadMove

SESSION_COOKIE = "tq_session"

app = FastAPI(title=settings.GAME_NAME, docs_url=None, redoc_url=None, openapi_url=None)
localweb.protect(app)
store = game.Store(Database(settings.data_path("twenty.db")), settings.data_path("checkpoints.db"))


class Move(BaseModel):
    text: str = Field(min_length=2, max_length=MAX_LINE)


class Register(BaseModel):
    email: str = Field(max_length=accounts.EMAIL_MAX)
    username: str = Field(max_length=40)
    password: str = Field(max_length=accounts.PASSWORD_MAX)


class Login(BaseModel):
    email: str = Field(max_length=accounts.EMAIL_MAX)
    password: str = Field(max_length=accounts.PASSWORD_MAX)


class Forgot(BaseModel):
    email: str = Field(max_length=accounts.EMAIL_MAX)


class ResetCheck(BaseModel):
    token: str = Field(max_length=200)


class Reset(BaseModel):
    token: str = Field(max_length=200)
    password: str = Field(max_length=accounts.PASSWORD_MAX)


class Rename(BaseModel):
    username: str = Field(max_length=40)


class Inspect(BaseModel):
    source: str = Field(max_length=40)
    answer: str | None = Field(default=None, max_length=40)


class Deduce(BaseModel):
    first: str = Field(max_length=40)
    second: str = Field(max_length=40)


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=accounts.PASSWORD_MAX)
    new_password: str = Field(max_length=accounts.PASSWORD_MAX)


class WardenChoice(BaseModel):
    provider: str = Field(max_length=20)
    model: str = Field(default="", max_length=120)
    api_key: str = Field(default="", max_length=warden.KEY_MAX)
    base_url: str = Field(default="", max_length=warden.ADDRESS_MAX)


@app.exception_handler(BadMove)
async def bad_move(request: Request, err: BadMove):
    return JSONResponse({"detail": str(err)}, status_code=409)


@app.exception_handler(game.NoGame)
async def no_game(request: Request, err: game.NoGame):
    return JSONResponse({"detail": str(err)}, status_code=404)


@app.exception_handler(accounts.AccountError)
async def account_error(request: Request, err: accounts.AccountError):
    return JSONResponse({"detail": str(err)}, status_code=err.status)


@app.exception_handler(llm.Offline)
async def warden_offline(request: Request, err: llm.Offline):
    return JSONResponse({"detail": f"The Warden could not answer. {err} Your question was not counted.",
                         "code": "key" if err.key_refused else "service", "source": err.source}, status_code=424)


@app.exception_handler(RequestValidationError)
async def bad_body(request: Request, err: RequestValidationError):
    if request.url.path.endswith(("/ask", "/guess")):
        return JSONResponse({"detail": f"Write 2 to {MAX_LINE} characters."}, status_code=422)
    return JSONResponse({"detail": "Fill in every field, and keep each one short."}, status_code=422)


def move(game_id: str, turn: dict, owner: int | None = None) -> dict:
    own = warden.config_for(store.db, owner) if owner is not None else None
    with store.lock(game_id, owner), llm.using(own):
        try:
            return store.play(game_id, turn, owner)
        except llm.Offline as err:
            err.source = "you" if own else "computer"
            raise


@app.post("/games")
def new_game():
    return store.view(store.create())


@app.get("/games/latest")
def latest_game():
    game_id = store.latest()
    return store.view(game_id) if game_id else None


@app.get("/games/{game_id}")
def one_game(game_id: str):
    return store.view(game_id)


@app.post("/games/{game_id}/ask")
def ask(game_id: str, body: Move):
    return move(game_id, {"action": "ask", "text": body.text})


@app.post("/games/{game_id}/guess")
def guess(game_id: str, body: Move):
    return move(game_id, {"action": "guess", "text": body.text})


@app.post("/games/{game_id}/hint")
def hint(game_id: str):
    return move(game_id, {"action": "hint"})


api = APIRouter(prefix="/api")


def current_user(request: Request) -> sqlite3.Row:
    token = request.cookies.get(SESSION_COOKIE)
    user = accounts.user_for_session(store.db, token) if token else None
    if user is None:
        raise accounts.AccountError("Sign in to continue.", 401)
    return user


def optional_user(request: Request) -> sqlite3.Row | None:
    token = request.cookies.get(SESSION_COOKIE)
    return accounts.user_for_session(store.db, token) if token else None


def sign_in(response: Response, user: sqlite3.Row) -> dict:
    response.set_cookie(SESSION_COOKIE, accounts.start_session(store.db, user["id"]),
                        max_age=accounts.SESSION_DAYS * 24 * 3600, httponly=True, samesite="lax",
                        secure=settings.secure_cookies(), path="/")
    return {"user": accounts.public(user)}


@api.post("/auth/register", status_code=201)
def register(body: Register, response: Response):
    return sign_in(response, accounts.create_user(store.db, body.email, body.username, body.password))


@api.post("/auth/login")
def login(body: Login, response: Response):
    return sign_in(response, accounts.authenticate(store.db, body.email, body.password))


@api.post("/auth/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        accounts.end_session(store.db, token)
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"detail": "Signed out."}


@api.get("/auth/me")
def me(user: sqlite3.Row = Depends(current_user)):
    return {"user": accounts.public(user)}


@api.post("/auth/forgot", status_code=202)
def forgot(body: Forgot):
    if not mailer.reset_available():
        raise accounts.AccountError(mailer.RESET_OFF, 409)
    found = accounts.request_reset(store.db, body.email)
    if found:
        user, token = found
        mailer.send_reset(user["email"], user["username"], token, accounts.RESET_MINUTES)
    return {"detail": "If that email has an account, a reset link is on its way. It works for "
                      f"{accounts.RESET_MINUTES} minutes."}


@api.post("/auth/reset/check")
def reset_check(body: ResetCheck):
    return {"valid": accounts.live_reset(store.db, body.token) is not None}


@api.post("/auth/reset")
def reset(body: Reset):
    accounts.reset_password(store.db, body.token, body.password)
    return {"detail": "Password changed. Sign in with your new password."}


@api.patch("/account/username")
def rename(body: Rename, user: sqlite3.Row = Depends(current_user)):
    return {"user": accounts.public(accounts.set_username(store.db, user["id"], body.username))}


@api.post("/account/password")
def change_password(body: PasswordChange, request: Request, user: sqlite3.Row = Depends(current_user)):
    accounts.change_password(store.db, user["id"], body.current_password, body.new_password,
                             request.cookies.get(SESSION_COOKIE))
    return {"detail": "Password changed. Any other device you were signed in on has been signed out."}


@api.get("/account/stats")
def account_stats(user: sqlite3.Row = Depends(current_user)):
    return leaderboard.stats(store.db, user["id"])


@api.get("/leaderboard")
def board(user: sqlite3.Row | None = Depends(optional_user)):
    return leaderboard.board(store.db, user_id=user["id"] if user else None)


@api.get("/warden")
def warden_status(user: sqlite3.Row = Depends(current_user)):
    return warden.status(store.db, user["id"])


@api.put("/warden")
def warden_save(body: WardenChoice, user: sqlite3.Row = Depends(current_user)):
    return warden.save(store.db, user["id"], body.provider, body.model, body.api_key, body.base_url)


@api.delete("/warden")
def warden_clear(user: sqlite3.Row = Depends(current_user)):
    return warden.clear(store.db, user["id"])


@api.post("/warden/models")
def warden_models(body: WardenChoice, user: sqlite3.Row = Depends(current_user)):
    return {"models": warden.models(store.db, user["id"], body.provider, body.api_key, body.base_url)}


@api.post("/games", status_code=201)
def api_new_game(user: sqlite3.Row = Depends(current_user)):
    return store.view(store.create(owner=user["id"]), user["id"])


@api.get("/games")
def api_games(user: sqlite3.Row = Depends(current_user)):
    return {"games": store.history(user["id"])}


@api.get("/games/current")
def api_current(user: sqlite3.Row = Depends(current_user)):
    game_id = store.latest(user["id"], playing=True)
    return store.view(game_id, user["id"]) if game_id else None


@api.get("/games/{game_id}")
def api_game(game_id: str, user: sqlite3.Row = Depends(current_user)):
    return store.view(game_id, user["id"])


@api.post("/games/{game_id}/ask")
def api_ask(game_id: str, body: Move, user: sqlite3.Row = Depends(current_user)):
    before = store.view(game_id, user["id"])
    earlier = [entry["text"] for entry in before["history"] if entry["who"] == "you" and entry["kind"] == "ask"]
    after = move(game_id, {"action": "ask", "text": body.text}, user["id"])
    return {**after, "insight": investigation.question_insight(body.text, earlier, after["category"])}


@api.post("/games/{game_id}/guess")
def api_guess(game_id: str, body: Move, user: sqlite3.Row = Depends(current_user)):
    return move(game_id, {"action": "guess", "text": body.text}, user["id"])


@api.post("/games/{game_id}/hint")
def api_hint(game_id: str, user: sqlite3.Row = Depends(current_user)):
    return move(game_id, {"action": "hint"}, user["id"])


@api.get("/games/{game_id}/investigation")
def api_investigation(game_id: str, user: sqlite3.Row = Depends(current_user)):
    secret = store.secret(game_id, user["id"])
    return investigation.public_state(investigation.case_for(), secret, investigation.load(store.db, game_id))


@api.post("/games/{game_id}/inspect")
def api_inspect(game_id: str, body: Inspect, user: sqlite3.Row = Depends(current_user)):
    with store.lock(game_id, user["id"]):
        return investigation.inspect(store.db, game_id, store.secret(game_id, user["id"]), body.source, body.answer)


@api.post("/games/{game_id}/deduce")
def api_deduce(game_id: str, body: Deduce, user: sqlite3.Row = Depends(current_user)):
    with store.lock(game_id, user["id"]):
        return investigation.deduce(store.db, game_id, store.secret(game_id, user["id"]), body.first, body.second)


@api.get("/games/{game_id}/report")
def api_report(game_id: str, user: sqlite3.Row = Depends(current_user)):
    view = store.view(game_id, user["id"])
    return investigation.report(store.db, game_id, store.secret(game_id, user["id"]), view)


class SetupBody(BaseModel):
    api_key: str = Field(default="", max_length=first_run.KEY_MAX)
    model: str = Field(default="", max_length=120)
    email: str = Field(default="", max_length=accounts.EMAIL_MAX)
    password: str = Field(default="", max_length=200)
    host: str = Field(default="", max_length=253)
    port: int | None = Field(default=None, ge=1, le=65535)
    skip_email: bool = False


def local_only(request: Request) -> None:
    if (request.client.host if request.client else "") not in localweb.LOCAL_CLIENTS:
        raise accounts.AccountError("Settings can only be changed on this computer.", 403)


@api.get("/health")
def health():
    return {"game": settings.GAME_NAME}


@api.get("/setup", dependencies=[Depends(local_only)])
def setup_status():
    return first_run.status()


@api.post("/setup/test-key", dependencies=[Depends(local_only)])
def setup_test_key(body: SetupBody):
    return first_run.test_key(body.api_key, body.model)


@api.post("/setup/test-email", dependencies=[Depends(local_only)])
def setup_test_email(body: SetupBody):
    return first_run.test_email(body.email, body.password, body.host, body.port)


@api.put("/setup", dependencies=[Depends(local_only)])
def setup_save(body: SetupBody):
    return first_run.save(body.api_key, body.model, body.email, body.password, body.host, body.port, body.skip_email)


app.include_router(api)
localweb.serve_page(app)

if __name__ == "__main__":
    localweb.run(app, 8401)
