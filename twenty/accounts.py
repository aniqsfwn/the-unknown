import hashlib
import hmac
import re
import secrets
import sqlite3
import threading
import time

from twenty import settings
from twenty.db import Database, stamp, stamp_after

PASSWORD_MIN = 8
PASSWORD_MAX = 128
USERNAME = re.compile(r"[A-Za-z0-9_.-]{3,20}")
EMAIL = re.compile(r"[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}")
EMAIL_MAX = 254
SESSION_DAYS = 30
RESET_MINUTES = 30
PLAYER_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
PLAYER_ID_LENGTH = 6
PLAYER_ID_TRIES = 20
SCRYPT = {"n": 2 ** 14, "r": 8, "p": 1}


class AccountError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


class Limiter:
    def __init__(self, limit: int, seconds: int):
        self.limit, self.seconds = limit, seconds
        self.hits: dict[str, list[float]] = {}
        self.guard = threading.Lock()

    def recent(self, key: str) -> list[float]:
        now = time.monotonic()
        return [moment for moment in self.hits.get(key, []) if now - moment < self.seconds]

    def blocked(self, key: str) -> bool:
        with self.guard:
            self.hits[key] = self.recent(key)
            return len(self.hits[key]) >= self.limit

    def record(self, key: str) -> None:
        with self.guard:
            self.hits[key] = [*self.recent(key), time.monotonic()]

    def clear(self, key: str) -> None:
        with self.guard:
            self.hits.pop(key, None)


login_failures = Limiter(limit=8, seconds=15 * 60)
reset_requests = Limiter(limit=5, seconds=15 * 60)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, dklen=32, **SCRYPT)
    return f"scrypt${SCRYPT['n']}${SCRYPT['r']}${SCRYPT['p']}${salt.hex()}${digest.hex()}"


def check_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, digest = stored.split("$")
        test = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p),
                              dklen=len(digest) // 2)
    except ValueError:
        return False
    return hmac.compare_digest(test.hex(), digest)


DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def clean_email(email: str) -> str:
    value = settings.clean_text(email or "").lower()
    if len(value) > EMAIL_MAX or not EMAIL.fullmatch(value):
        raise AccountError("Enter a valid email address.", 422)
    return value


def clean_username(username: str) -> str:
    value = settings.clean_text(username or "")
    if not USERNAME.fullmatch(value):
        raise AccountError("A username is 3 to 20 letters, numbers, dots, dashes or underscores.", 422)
    return value


def check_new_password(password: str, *others: str) -> str:
    password = password or ""
    if not PASSWORD_MIN <= len(password) <= PASSWORD_MAX:
        raise AccountError(f"A password is {PASSWORD_MIN} to {PASSWORD_MAX} characters.", 422)
    if password.isdigit() or password.isalpha():
        raise AccountError("Mix letters with numbers or symbols in your password.", 422)
    if any(len(other) >= 3 and other.lower() in password.lower() for other in others):
        raise AccountError("Your password must not contain your email or username.", 422)
    return password


def new_player_id() -> str:
    return "TQ-" + "".join(secrets.choice(PLAYER_ALPHABET) for _ in range(PLAYER_ID_LENGTH))


def public(user: sqlite3.Row) -> dict:
    return {"username": user["username"], "player_id": user["player_id"], "email": user["email"],
            "created_at": user["created_at"]}


def user_by_id(db: Database, user_id: int) -> sqlite3.Row:
    user = db.one("SELECT * FROM users WHERE id = ?", (user_id,))
    if user is None:
        raise AccountError("This account no longer exists.", 401)
    return user


def username_taken(db: Database, username: str, except_id: int | None = None) -> bool:
    row = db.one("SELECT id FROM users WHERE username_key = ?", (username.lower(),))
    return row is not None and row["id"] != except_id


def create_user(db: Database, email: str, username: str, password: str) -> sqlite3.Row:
    email, username = clean_email(email), clean_username(username)
    check_new_password(password, email.split("@")[0], username)
    if db.one("SELECT id FROM users WHERE email = ?", (email,)):
        raise AccountError("That email already has an account. Sign in or reset your password.", 409)
    if username_taken(db, username):
        raise AccountError("That username is taken. Try another one.", 409)
    password_hash, now = hash_password(password), stamp()
    for _ in range(PLAYER_ID_TRIES):
        try:
            cursor = db.run(
                "INSERT INTO users (email, username, username_key, player_id, password_hash, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                (email, username, username.lower(), new_player_id(), password_hash, now, now))
            return user_by_id(db, cursor.lastrowid)
        except sqlite3.IntegrityError as err:
            if "player_id" not in str(err):
                raise AccountError("That email or username was just taken. Try again.", 409) from None
    raise AccountError("Could not create a unique player id. Try again.", 503)


def authenticate(db: Database, email: str, password: str) -> sqlite3.Row:
    key = settings.clean_text(email or "").lower()
    if login_failures.blocked(key):
        raise AccountError("Too many wrong passwords. Wait 15 minutes or reset your password.", 429)
    user = db.one("SELECT * FROM users WHERE email = ?", (key,))
    if not check_password(password or "", user["password_hash"] if user else DUMMY_HASH) or user is None:
        login_failures.record(key)
        raise AccountError("That email and password do not match.", 401)
    login_failures.clear(key)
    return user


def start_session(db: Database, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    db.run("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
           (token_hash(token), user_id, stamp(), stamp_after(days=SESSION_DAYS)))
    db.run("DELETE FROM sessions WHERE expires_at < ?", (stamp(),))
    return token


def end_session(db: Database, token: str) -> None:
    db.run("DELETE FROM sessions WHERE token_hash = ?", (token_hash(token),))


def user_for_session(db: Database, token: str) -> sqlite3.Row | None:
    return db.one("SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id "
                  "WHERE sessions.token_hash = ? AND sessions.expires_at > ?", (token_hash(token), stamp()))


def set_password(db: Database, user_id: int, password: str) -> None:
    db.run("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", (hash_password(password), stamp(), user_id))


def request_reset(db: Database, email: str) -> tuple[sqlite3.Row, str] | None:
    key = settings.clean_text(email or "").lower()
    if reset_requests.blocked(key):
        return None
    reset_requests.record(key)
    user = db.one("SELECT * FROM users WHERE email = ?", (key,))
    if user is None:
        return None
    token = secrets.token_urlsafe(32)
    with db.transaction():
        db.run("DELETE FROM reset_tokens WHERE user_id = ?", (user["id"],))
        db.run("INSERT INTO reset_tokens (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
               (token_hash(token), user["id"], stamp(), stamp_after(minutes=RESET_MINUTES)))
    return user, token


def live_reset(db: Database, token: str) -> sqlite3.Row | None:
    return db.one("SELECT * FROM reset_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?",
                  (token_hash(token or ""), stamp()))


def reset_password(db: Database, token: str, password: str) -> sqlite3.Row:
    reset = live_reset(db, token)
    if reset is None:
        raise AccountError("This reset link is invalid or has expired. Ask for a new one.", 400)
    user = user_by_id(db, reset["user_id"])
    check_new_password(password, user["email"].split("@")[0], user["username"])
    with db.transaction():
        set_password(db, user["id"], password)
        db.run("UPDATE reset_tokens SET used_at = ? WHERE token_hash = ?", (stamp(), reset["token_hash"]))
        db.run("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
    login_failures.clear(user["email"])
    return user


def change_password(db: Database, user_id: int, current: str, new: str, keep_token: str | None) -> None:
    user = user_by_id(db, user_id)
    if not check_password(current or "", user["password_hash"]):
        raise AccountError("Your current password is wrong.", 403)
    if current == new:
        raise AccountError("Choose a password you have not used here.", 422)
    check_new_password(new, user["email"].split("@")[0], user["username"])
    with db.transaction():
        set_password(db, user_id, new)
        db.run("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", (user_id, token_hash(keep_token or "")))


def set_username(db: Database, user_id: int, username: str) -> sqlite3.Row:
    username = clean_username(username)
    if username_taken(db, username, except_id=user_id):
        raise AccountError("That username is taken. Try another one.", 409)
    try:
        db.run("UPDATE users SET username = ?, username_key = ?, updated_at = ? WHERE id = ?",
               (username, username.lower(), stamp(), user_id))
    except sqlite3.IntegrityError:
        raise AccountError("That username is taken. Try another one.", 409) from None
    return user_by_id(db, user_id)
