import json
import os
import sqlite3

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from twenty import accounts, api, first_run, game, llm, localweb, settings
from twenty.db import Database

LOCAL = "http://127.0.0.1:8401"
KEY = "test-key-abcdefghijklmnop"
PASSWORD = "lantern-42"


@pytest.fixture(autouse=True)
def clean_settings(tmp_path, monkeypatch):
    monkeypatch.setenv("TQ_CONFIG_DIR", str(tmp_path / "config"))
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    monkeypatch.delenv("LLM_MODEL", raising=False)
    settings.forget_saved()
    first_run.tries.hits.clear()
    yield
    settings.forget_saved()


@pytest.fixture
def checked(monkeypatch):
    seen = []
    monkeypatch.setattr(llm, "check", seen.append)
    return seen


@pytest.fixture
def store(monkeypatch):
    fresh = game.Store()
    monkeypatch.setattr(api, "store", fresh)
    return fresh


def client() -> TestClient:
    return TestClient(api.app, base_url=LOCAL)


def test_first_run_is_needed_until_a_key_is_saved(checked):
    status = client().get("/api/setup").json()
    assert status["done"] is False
    assert status["key_hint"] is None
    assert status["model"] == settings.DEFAULT_MODEL == "gpt-6-luna"
    assert status["key_url"] == "https://platform.openai.com/api-keys"
    assert status["reset"] is True


def test_saving_the_key_writes_settings_json_and_never_returns_the_key(checked):
    response = client().put("/api/setup", json={"api_key": KEY, "model": "gpt-5.6-luna", "skip_email": True})
    assert response.status_code == 200, response.text
    assert KEY not in response.text
    assert response.json()["done"] is True and response.json()["key_hint"] == "…mnop"
    assert checked == [{"provider": "openai", "model": "gpt-5.6-luna", "api_key": KEY, "base_url": ""}]
    stored = json.loads(settings.settings_file().read_text(encoding="utf-8"))
    assert KEY not in json.dumps(stored)
    assert stored["LLM_PROVIDER"] == "openai" and stored["LLM_MODEL"] == "gpt-5.6-luna"
    if os.name != "nt":
        assert settings.settings_file().stat().st_mode & 0o077 == 0
    settings.forget_saved()
    assert settings.llm_settings() == {"provider": "openai", "model": "gpt-5.6-luna", "api_key": KEY, "base_url": ""}
    assert KEY not in client().get("/api/setup").text


def test_only_the_listed_models_can_be_saved(checked):
    status = client().get("/api/setup").json()
    assert [model["id"] for model in status["models"]] == ["gpt-6-luna", "gpt-5.6-luna", "gpt-4.1-mini"]
    refused = client().put("/api/setup", json={"api_key": KEY, "model": "gpt-4o", "skip_email": True})
    assert refused.status_code == 422 and refused.json()["detail"] == "Choose one of the listed models."
    assert checked == []


def test_a_saved_model_that_is_not_listed_falls_back_to_the_default(checked):
    settings.save({"LLM_PROVIDER": "openai", "LLM_MODEL": "gpt-4o-mini", "LLM_API_KEY": KEY})
    assert settings.llm_settings()["model"] == settings.DEFAULT_MODEL
    assert client().get("/api/setup").json()["model"] == settings.DEFAULT_MODEL


def test_a_developer_model_in_the_environment_is_kept(monkeypatch):
    monkeypatch.setenv("LLM_MODEL", "any-model-for-testing")
    monkeypatch.setenv("LLM_API_KEY", KEY)
    assert settings.llm_settings()["model"] == "any-model-for-testing"


def test_a_rejected_key_is_not_saved(monkeypatch):
    def refuse(config):
        raise llm.Offline("The AI service refused the API key.", True)
    monkeypatch.setattr(llm, "check", refuse)
    test = client().post("/api/setup/test-key", json={"api_key": KEY})
    assert test.status_code == 400 and test.json()["detail"] == "The AI service refused the API key."
    assert client().put("/api/setup", json={"api_key": KEY, "skip_email": True}).status_code == 400
    assert not settings.settings_file().exists()


def test_environment_settings_win_over_settings_json(checked, monkeypatch):
    client().put("/api/setup", json={"api_key": KEY, "skip_email": True})
    monkeypatch.setenv("LLM_MODEL", "gpt-from-env")
    assert settings.llm_settings()["model"] == "gpt-from-env"
    assert settings.llm_settings()["api_key"] == KEY


def test_email_is_saved_with_a_guessed_server_and_password_reset_turns_on(checked, monkeypatch):
    monkeypatch.setenv("MAIL_OUTBOX", "false")
    assert client().get("/api/setup").json()["reset"] is False
    saved = client().put("/api/setup", json={"api_key": KEY, "email": "Me@Gmail.com", "password": "abcd efgh ijkl mnop"})
    assert saved.status_code == 200, saved.text
    status = saved.json()
    assert status["email"] == "me@gmail.com" and status["mail_host"] == "smtp.gmail.com" and status["mail_port"] == 587
    assert status["reset"] is True
    assert "abcdefghijklmnop" not in saved.text and "abcdefghijklmnop" not in settings.settings_file().read_text()
    assert settings.setting("SMTP_PASSWORD") == "abcdefghijklmnop"
    skipped = client().put("/api/setup", json={"skip_email": True}).json()
    assert skipped["email"] is None and skipped["reset"] is False


@pytest.mark.parametrize("body, detail", [
    ({"api_key": ""}, "Paste your OpenAI API key."),
    ({"api_key": "sk bad key"}, "That key does not look right. Copy it again, without spaces."),
    ({"api_key": KEY, "email": "not-an-email"}, "Enter a valid email address, or press Skip email."),
    ({"api_key": KEY, "email": "me@example.org"}, "Enter the email app password, or press Skip email."),
    ({"api_key": KEY, "email": "me@example.org", "password": "secret"}, "Enter your provider's mail server, for example smtp.example.com."),
])
def test_wrong_setup_values_are_explained(checked, body, detail):
    response = client().put("/api/setup", json=body)
    assert response.status_code == 422
    assert response.json()["detail"] == detail


def test_test_email_sends_to_the_same_address(monkeypatch):
    sent = []
    monkeypatch.setattr("twenty.mailer.send_test", lambda address, host, port, password: sent.append((address, host, port)))
    response = client().post("/api/setup/test-email", json={"email": "me@outlook.com", "password": "app-pass"})
    assert response.status_code == 200, response.text
    assert sent == [("me@outlook.com", "smtp-mail.outlook.com", 587)]


def test_setup_is_local_only(monkeypatch):
    outside = TestClient(api.app, base_url=LOCAL, client=("192.168.1.20", 50000))
    assert outside.get("/api/setup").status_code == 403
    assert outside.put("/api/setup", json={"api_key": KEY}).status_code == 403
    assert client().put("/api/setup", json={"api_key": KEY}, headers={"origin": "https://evil.example"}).status_code == 403


def test_forgot_password_says_reset_is_off_without_email(store, monkeypatch):
    monkeypatch.setenv("MAIL_OUTBOX", "false")
    response = client().post("/api/auth/forgot", json={"email": "someone@example.com"})
    assert response.status_code == 409
    assert response.json()["detail"] == "Password reset is off. Add an email in Settings."


def test_a_game_id_can_never_change():
    db = Database()
    user = accounts.create_user(db, "holmes@example.com", "holmes", PASSWORD)
    with pytest.raises(sqlite3.IntegrityError, match="A Game ID can never change"):
        db.run("UPDATE users SET player_id = 'TQ-AAAAAA' WHERE id = ?", (user["id"],))
    db.run("UPDATE users SET username = 'sherlock' WHERE id = ?", (user["id"],))


def test_email_and_username_are_unique_ignoring_case():
    db = Database()
    accounts.create_user(db, "holmes@example.com", "Holmes", PASSWORD)
    with pytest.raises(sqlite3.IntegrityError):
        db.run("INSERT INTO users (email, username, username_key, player_id, password_hash, created_at, updated_at) "
               "VALUES ('HOLMES@example.com', 'other', 'other', 'TQ-BBBBBB', 'x', 'now', 'now')")
    with pytest.raises(sqlite3.IntegrityError):
        db.run("INSERT INTO users (email, username, username_key, player_id, password_hash, created_at, updated_at) "
               "VALUES ('other@example.com', 'HOLMES', 'holmes2', 'TQ-CCCCCC', 'x', 'now', 'now')")


def test_a_refused_computer_key_is_reported_as_a_key_problem(store, monkeypatch):
    def refuse(system, user):
        error = Exception("refused")
        error.status_code = 401
        raise error
    monkeypatch.setattr(llm, "ask", refuse)
    player = client()
    player.post("/api/auth/register", json={"email": "w@example.com", "username": "watson", "password": PASSWORD})
    user = accounts.user_for_session(store.db, player.cookies.get(api.SESSION_COOKIE))
    game_id = store.create("telescope", owner=user["id"])
    response = player.post(f"/api/games/{game_id}/ask", json={"text": "Is it made of metal?"})
    assert response.status_code == 424
    assert response.json()["code"] == "key" and response.json()["source"] == "computer"


def test_the_built_page_is_served_with_its_own_routes(tmp_path, monkeypatch):
    folder = tmp_path / "page"
    (folder / "_nuxt").mkdir(parents=True)
    (folder / "unknown").mkdir()
    (folder / "index.html").write_text("home", encoding="utf-8")
    (folder / "200.html").write_text("shell", encoding="utf-8")
    (folder / "_nuxt" / "app.js").write_text("code", encoding="utf-8")
    (folder / "unknown" / "index.html").write_text("game", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("no", encoding="utf-8")
    monkeypatch.setattr(settings, "page_dir", lambda: folder)
    app = FastAPI()
    localweb.protect(app)
    localweb.serve_page(app)
    web = TestClient(app, base_url=LOCAL)
    assert web.get("/").text == "home"
    assert web.get("/login").text == "shell"
    assert web.get("/unknown/").text == "game"
    assert web.get("/unknown", follow_redirects=False).headers["location"] == "/unknown/"
    assert web.get("/_nuxt/app.js").headers["cache-control"].startswith("public")
    assert web.get("/_nuxt/missing.js").status_code == 404
    assert web.get("/..%2Fsecret.txt").status_code == 404
    assert "wasm-unsafe-eval" in web.get("/").headers["content-security-policy"]
