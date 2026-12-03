import re

import pytest
from fastapi.testclient import TestClient

from twenty import accounts
from twenty import game
from twenty import leaderboard
from twenty import api
from twenty import mailer
from twenty import rules
from twenty.db import Database

LOCAL = "http://127.0.0.1:8401"
PASSWORD = "lantern-42"


@pytest.fixture(autouse=True)
def fresh_limits():
    accounts.login_failures.hits.clear()
    accounts.reset_requests.hits.clear()


@pytest.fixture
def store(monkeypatch):
    fresh = game.Store()
    monkeypatch.setattr(api, "store", fresh)
    return fresh


@pytest.fixture
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr(mailer, "send", lambda to, subject, body: sent.append({"to": to, "body": body}))
    return sent


def client() -> TestClient:
    return TestClient(api.app, base_url=LOCAL)


def register(name="sherlock", email=None, password=PASSWORD) -> TestClient:
    player = client()
    response = player.post("/api/auth/register", json={"email": email or f"{name}@example.com", "username": name,
                                                        "password": password})
    assert response.status_code == 201, response.text
    return player


def finish(store: game.Store, player: TestClient, secret: str, wrong: int = 0, win: bool = True) -> None:
    user = accounts.user_for_session(store.db, player.cookies.get(api.SESSION_COOKIE))
    game_id = store.create(secret, owner=user["id"])
    for _ in range(wrong):
        store.play(game_id, {"action": "guess", "text": "not it"}, user["id"])
    if win:
        store.play(game_id, {"action": "guess", "text": secret}, user["id"])
    else:
        while store.view(game_id, user["id"])["status"] == "playing":
            store.play(game_id, {"action": "ask", "text": "Is it here?"}, user["id"])


def test_register_signs_in_and_gives_a_player_id(store):
    player = register()
    me = player.get("/api/auth/me").json()["user"]
    assert me["username"] == "sherlock"
    assert re.fullmatch(r"TQ-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}", me["player_id"])
    assert "password" not in str(me)
    stored = store.db.one("SELECT password_hash FROM users")["password_hash"]
    assert stored.startswith("scrypt$") and PASSWORD not in stored


def test_session_cookie_is_http_only(store):
    response = client().post("/api/auth/register", json={"email": "a@example.com", "username": "agent",
                                                          "password": PASSWORD})
    assert response.status_code == 201, response.text
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie


def test_duplicate_email_and_username_are_refused(store):
    register("watson")
    same_email = client().post("/api/auth/register", json={"email": "WATSON@example.com", "username": "other",
                                                           "password": PASSWORD})
    assert same_email.status_code == 409
    same_name = client().post("/api/auth/register", json={"email": "new@example.com", "username": "Watson",
                                                          "password": PASSWORD})
    assert same_name.status_code == 409


@pytest.mark.parametrize("body", [
    {"email": "not-an-email", "username": "valid_name", "password": PASSWORD},
    {"email": "ok@example.com", "username": "x", "password": PASSWORD},
    {"email": "ok@example.com", "username": "valid_name", "password": "short1"},
    {"email": "ok@example.com", "username": "valid_name", "password": "onlyletters"},
])
def test_bad_registration_is_refused(store, body):
    response = client().post("/api/auth/register", json=body)
    assert response.status_code == 422
    assert response.json()["detail"]


def test_player_ids_never_repeat_even_when_the_generator_collides(store, monkeypatch):
    ids = iter(["TQ-AAAAAA", "TQ-AAAAAA", "TQ-BBBBBB"])
    monkeypatch.setattr(accounts, "new_player_id", lambda: next(ids))
    first = accounts.create_user(store.db, "one@example.com", "one_user", PASSWORD)
    second = accounts.create_user(store.db, "two@example.com", "two_user", PASSWORD)
    assert (first["player_id"], second["player_id"]) == ("TQ-AAAAAA", "TQ-BBBBBB")


def test_many_players_get_distinct_ids(store):
    users = [accounts.create_user(store.db, f"p{index}@example.com", f"player{index}", PASSWORD) for index in range(40)]
    assert len({user["player_id"] for user in users}) == 40


def test_login_logout_and_wrong_password(store):
    register("holmes")
    player = client()
    assert player.post("/api/auth/login", json={"email": "holmes@example.com", "password": "wrong-pass-1"}).status_code == 401
    assert player.post("/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD}).status_code == 401
    assert player.post("/api/auth/login", json={"email": "Holmes@Example.com", "password": PASSWORD}).status_code == 200
    assert player.get("/api/auth/me").status_code == 200
    player.post("/api/auth/logout")
    assert player.get("/api/auth/me").status_code == 401


def test_repeated_wrong_passwords_are_slowed_down(store):
    register("marple")
    player = client()
    codes = [player.post("/api/auth/login", json={"email": "marple@example.com", "password": "wrong-pass-1"}).status_code
             for _ in range(accounts.login_failures.limit + 1)]
    assert codes[-1] == 429


def test_forgot_and_reset_password(store, outbox):
    old = register("poirot")
    unknown = client().post("/api/auth/forgot", json={"email": "ghost@example.com"})
    known = client().post("/api/auth/forgot", json={"email": "poirot@example.com"})
    assert unknown.status_code == known.status_code == 202
    assert unknown.json() == known.json()
    assert len(outbox) == 1 and outbox[0]["to"] == "poirot@example.com"
    token = re.search(r"token=([\w-]+)", outbox[0]["body"]).group(1)
    assert client().post("/api/auth/reset/check", json={"token": token}).json() == {"valid": True}
    assert client().post("/api/auth/reset", json={"token": token, "password": "new-lantern-7"}).status_code == 200
    assert old.get("/api/auth/me").status_code == 401
    assert client().post("/api/auth/reset", json={"token": token, "password": "again-lantern-8"}).status_code == 400
    assert client().post("/api/auth/reset/check", json={"token": token}).json() == {"valid": False}
    assert client().post("/api/auth/login", json={"email": "poirot@example.com", "password": PASSWORD}).status_code == 401
    assert client().post("/api/auth/login", json={"email": "poirot@example.com", "password": "new-lantern-7"}).status_code == 200


def test_reset_link_is_saved_to_the_outbox_without_smtp(store, tmp_path, monkeypatch):
    monkeypatch.setenv("TQ_DATA_DIR", str(tmp_path))
    accounts.create_user(store.db, "lupin@example.com", "lupin", PASSWORD)
    client().post("/api/auth/forgot", json={"email": "lupin@example.com"})
    saved = list((tmp_path / "outbox").glob("*.eml"))
    assert len(saved) == 1
    raw = saved[0].read_text(encoding="utf-8")
    token = re.search(r"reset-password\?token=([\w-]+)$", raw, re.MULTILINE).group(1)
    assert client().post("/api/auth/reset", json={"token": token, "password": "fresh-lantern-5"}).status_code == 200


def test_change_password_needs_the_current_one_and_signs_out_other_devices(store):
    laptop = register("morse")
    phone = client()
    phone.post("/api/auth/login", json={"email": "morse@example.com", "password": PASSWORD})
    wrong = laptop.post("/api/account/password", json={"current_password": "nope-nope-1", "new_password": "brand-new-9"})
    assert wrong.status_code == 403
    assert laptop.post("/api/account/password", json={"current_password": PASSWORD, "new_password": "brand-new-9"}).status_code == 200
    assert laptop.get("/api/auth/me").status_code == 200
    assert phone.get("/api/auth/me").status_code == 401


def test_set_username_keeps_names_unique(store):
    register("vera")
    player = register("columbo")
    assert player.patch("/api/account/username", json={"username": "VERA"}).status_code == 409
    renamed = player.patch("/api/account/username", json={"username": "lieutenant"})
    assert renamed.json()["user"]["username"] == "lieutenant"
    assert player.patch("/api/account/username", json={"username": "bad name!"}).status_code == 422


def test_api_games_need_sign_in_and_stay_private(store):
    assert client().post("/api/games").status_code == 401
    alice, bob = register("alice"), register("bobby")
    game_id = alice.post("/api/games").json()["id"]
    assert bob.get(f"/api/games/{game_id}").status_code == 404
    assert bob.post(f"/api/games/{game_id}/ask", json={"text": "Is it alive?"}).status_code == 404
    assert client().get(f"/games/{game_id}").status_code == 404
    played = alice.post(f"/api/games/{game_id}/ask", json={"text": "Is it alive?"}).json()
    assert played["used"] == 1 and played["answer"] is None
    assert alice.get("/api/games/current").json()["id"] == game_id


def test_game_state_survives_a_restart(tmp_path):
    first = game.Store(Database(tmp_path / "twenty.db"), tmp_path / "checkpoints.db")
    user = accounts.create_user(first.db, "keeper@example.com", "keeper", PASSWORD)
    game_id = first.create("elephant", owner=user["id"])
    first.play(game_id, {"action": "ask", "text": "Does it have a trunk?"}, user["id"])
    second = game.Store(Database(tmp_path / "twenty.db"), tmp_path / "checkpoints.db")
    view = second.view(game_id, user["id"])
    assert view["used"] == 1 and view["history"][-1]["text"] == "yes"
    assert second.latest(user["id"], playing=True) == game_id
    row = second.db.one("SELECT status, used FROM games WHERE id = ?", (game_id,))
    assert (row["status"], row["used"]) == ("playing", 1)


def test_leaderboard_ranks_by_score_then_wins(store):
    fast, slow, loser = register("quick"), register("steady"), register("unlucky")
    finish(store, fast, "moon")
    finish(store, slow, "pizza", wrong=4)
    finish(store, slow, "banana", wrong=2)
    finish(store, loser, "guitar", win=False)
    board = slow.get("/api/leaderboard").json()
    names = [entry["username"] for entry in board["entries"]]
    assert names == ["steady", "quick", "unlucky"]
    assert board["entries"][0]["score"] == leaderboard.points(5) + leaderboard.points(3)
    assert board["entries"][1]["best"] == 1
    assert board["entries"][2]["wins"] == 0
    assert board["me"]["rank"] == 1
    assert "user_id" not in str(board) and "email" not in str(board)
    stats = slow.get("/api/account/stats").json()
    assert (stats["wins"], stats["losses"], stats["rank"]) == (2, 0, 1)


def test_history_lists_finished_cases_with_answers(store):
    player = register("archivist")
    finish(store, player, "telescope", wrong=1)
    games = player.get("/api/games").json()["games"]
    assert games[0]["status"] == "won" and games[0]["answer"] == "telescope" and games[0]["used"] == 2
    current = player.post("/api/games").json()
    listed = player.get("/api/games").json()["games"][0]
    assert listed["id"] == current["id"] and listed["answer"] is None
    assert rules.BY_ID["telescope"]["name"] not in str(current)
