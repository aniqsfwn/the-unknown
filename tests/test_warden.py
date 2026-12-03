import os
import urllib.error

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage

from twenty import accounts
from twenty import game
from twenty import llm
from twenty import api
from twenty import vault
from twenty import warden

LOCAL = "http://127.0.0.1:8401"
PASSWORD = "lantern-42"
KEY = "test-key-abcdefghijklmnop"


class ServiceError(Exception):
    def __init__(self, status_code: int):
        super().__init__(f"service said {status_code}")
        self.status_code = status_code


class FakeModel:
    def __init__(self, config: dict, calls: list, reply: str = '{"answer": "yes"}', failure: Exception | None = None):
        self.config, self.calls, self.reply, self.failure = config, calls, reply, failure

    def invoke(self, messages):
        self.calls.append(self.config)
        if self.failure:
            raise self.failure
        return AIMessage(content=self.reply, usage_metadata={"input_tokens": 5, "output_tokens": 2, "total_tokens": 7})


@pytest.fixture(autouse=True)
def fresh_limits():
    warden.lookups.hits.clear()


@pytest.fixture
def store(monkeypatch):
    fresh = game.Store()
    monkeypatch.setattr(api, "store", fresh)
    return fresh


@pytest.fixture
def checked(monkeypatch):
    seen = []
    monkeypatch.setattr(llm, "check", seen.append)
    return seen


def player(name="holmes") -> TestClient:
    client = TestClient(api.app, base_url=LOCAL)
    response = client.post("/api/auth/register", json={"email": f"{name}@example.com", "username": name,
                                                       "password": PASSWORD})
    assert response.status_code == 201, response.text
    return client


def user_id(store, client) -> int:
    return accounts.user_for_session(store.db, client.cookies.get(api.SESSION_COOKIE))["id"]


def save_openai(client, key=KEY, model="gpt-test"):
    return client.put("/api/warden", json={"provider": "openai", "model": model, "api_key": key})


def test_a_new_player_uses_the_computer_setting(store):
    status = player().get("/api/warden").json()
    assert status["mine"] is None
    assert status["active"] == {"label": "Practice mode", "practice": True, "source": "computer"}
    assert [item["id"] for item in status["providers"]] == list(warden.PROVIDERS)
    assert all("chat" not in item for item in status["providers"])


def test_the_warden_settings_need_sign_in(store):
    anonymous = TestClient(api.app, base_url=LOCAL)
    assert anonymous.get("/api/warden").status_code == 401
    assert anonymous.put("/api/warden", json={"provider": "practice"}).status_code == 401


def test_a_saved_key_is_checked_locked_and_never_sent_back(store, checked):
    client = player()
    response = save_openai(client)
    assert response.status_code == 200, response.text
    assert KEY not in response.text
    assert response.json()["mine"]["key_hint"] == "…mnop"
    assert response.json()["active"] == {"label": "OpenAI · gpt-test", "practice": False, "source": "you"}
    assert checked == [{"provider": "openai", "model": "gpt-test", "api_key": KEY, "base_url": ""}]
    stored = store.db.one("SELECT api_key FROM wardens")["api_key"]
    assert KEY not in stored
    assert stored.startswith("dpapi:" if os.name == "nt" else "plain:")
    assert vault.unseal(stored) == KEY
    assert KEY not in client.get("/api/warden").text


def test_a_key_the_service_refuses_is_not_saved(store, monkeypatch):
    def refuse(config):
        raise llm.Offline("The AI service refused the API key.")
    monkeypatch.setattr(llm, "check", refuse)
    client = player()
    response = save_openai(client)
    assert response.status_code == 400
    assert response.json()["detail"] == "Not saved. The AI service refused the API key."
    assert client.get("/api/warden").json()["mine"] is None


def test_each_player_questions_their_own_warden(store, checked, monkeypatch):
    calls = []
    monkeypatch.setattr(llm, "get_llm", lambda config=None, timeout=60: FakeModel(config or llm.current(), calls))
    holmes, watson = player("holmes"), player("watson")
    save_openai(holmes)
    holmes_game = store.create("telescope", owner=user_id(store, holmes))
    watson_game = store.create("telescope", owner=user_id(store, watson))
    answer = holmes.post(f"/api/games/{holmes_game}/ask", json={"text": "Is it made of metal?"})
    assert answer.status_code == 200, answer.text
    assert answer.json()["history"][-1]["text"] == "yes"
    assert calls == [{"provider": "openai", "model": "gpt-test", "api_key": KEY, "base_url": ""}]
    assert watson.post(f"/api/games/{watson_game}/ask", json={"text": "Is it made of metal?"}).status_code == 200
    assert len(calls) == 1


def test_a_failing_service_does_not_spend_the_question(store, checked, monkeypatch):
    calls = []
    failure = {"error": ServiceError(429)}
    monkeypatch.setattr(llm, "get_llm",
                        lambda config=None, timeout=60: FakeModel(config or llm.current(), calls, failure=failure["error"]))
    client = player()
    save_openai(client)
    game_id = store.create("telescope", owner=user_id(store, client))
    refused = client.post(f"/api/games/{game_id}/ask", json={"text": "Is it made of metal?"})
    assert refused.status_code == 424
    assert "credit has run out" in refused.json()["detail"]
    assert "not counted" in refused.json()["detail"]
    assert client.get(f"/api/games/{game_id}").json()["used"] == 0
    failure["error"] = None
    again = client.post(f"/api/games/{game_id}/ask", json={"text": "Is it made of metal?"})
    assert again.status_code == 200, again.text
    assert again.json()["used"] == 1
    assert [entry["text"] for entry in again.json()["history"]] == ["Is it made of metal?", "yes"]


def test_the_hint_still_comes_when_the_service_fails(store, checked, monkeypatch):
    monkeypatch.setattr(llm, "get_llm", lambda config=None, timeout=60: FakeModel(config, [], failure=ServiceError(503)))
    client = player()
    save_openai(client)
    uid = user_id(store, client)
    game_id = store.create("telescope", owner=uid)
    for _ in range(10):
        store.play(game_id, {"action": "guess", "text": "not it"}, uid)
    hint = client.post(f"/api/games/{game_id}/hint")
    assert hint.status_code == 200, hint.text
    assert hint.json()["history"][-1]["kind"] == "hint"


def test_a_blank_key_keeps_the_saved_key_for_the_same_service(store, checked):
    client = player()
    save_openai(client)
    assert save_openai(client, key="", model="gpt-other").status_code == 200
    assert checked[-1]["api_key"] == KEY and checked[-1]["model"] == "gpt-other"
    other = client.put("/api/warden", json={"provider": "anthropic", "model": "claude-test"})
    assert other.status_code == 422
    assert other.json()["detail"] == "Enter your Anthropic Claude API key."


def test_practice_mode_and_back_to_the_computer_setting(store, checked):
    client = player()
    save_openai(client)
    practice = client.put("/api/warden", json={"provider": "practice"}).json()
    assert practice["active"] == {"label": "Practice mode", "practice": True, "source": "you"}
    assert store.db.one("SELECT api_key FROM wardens")["api_key"] == ""
    cleared = client.delete("/api/warden").json()
    assert cleared["mine"] is None and cleared["active"]["source"] == "computer"
    assert checked == [{"provider": "openai", "model": "gpt-test", "api_key": KEY, "base_url": ""}]


@pytest.mark.parametrize("choice, detail", [
    ({"provider": "skynet", "model": "x"}, "Choose one of the listed AI services."),
    ({"provider": "openai", "model": "gpt test; drop", "api_key": KEY}, "Choose a model from the list, or type its exact name."),
    ({"provider": "openai", "model": "gpt-test", "api_key": "sk test"}, "That API key does not look right. Paste it again, without spaces."),
    ({"provider": "compatible", "model": "llama"}, "Enter the service's API address, for example https://openrouter.ai/api/v1."),
    ({"provider": "compatible", "model": "llama", "base_url": "ftp://files.example.com"}, "The address must start with http:// or https://."),
])
def test_wrong_settings_are_explained(store, checked, choice, detail):
    response = player().put("/api/warden", json=choice)
    assert response.status_code == 422
    assert response.json()["detail"] == detail
    assert checked == []


def test_compatible_and_ollama_settings(store, checked):
    client = player()
    compatible = client.put("/api/warden", json={"provider": "compatible", "model": "meta/llama-3:8b",
                                                 "base_url": "https://example.com/api/v1/"})
    assert compatible.status_code == 200, compatible.text
    assert checked[-1] == {"provider": "openai", "model": "meta/llama-3:8b", "api_key": "not-needed",
                           "base_url": "https://example.com/api/v1"}
    assert compatible.json()["active"]["label"] == "OpenAI-compatible service · meta/llama-3:8b"
    ollama = client.put("/api/warden", json={"provider": "ollama", "model": "llama3.2", "api_key": KEY})
    assert ollama.status_code == 200, ollama.text
    assert checked[-1] == {"provider": "ollama", "model": "llama3.2", "api_key": "", "base_url": "http://127.0.0.1:11434"}


def test_the_model_list_uses_the_saved_key_and_skips_non_chat_models(store, checked, monkeypatch):
    seen = []

    def fake_fetch(url, headers):
        seen.append((url, headers))
        return {"data": [{"id": "gpt-b"}, {"id": "text-embedding-3-small"}, {"id": "whisper-1"}, {"id": "gpt-a"},
                         {"id": "gpt-image-1"}]}
    monkeypatch.setattr(warden, "fetch", fake_fetch)
    client = player()
    save_openai(client)
    response = client.post("/api/warden/models", json={"provider": "openai"})
    assert response.status_code == 200, response.text
    assert response.json() == {"models": ["gpt-a", "gpt-b"]}
    assert seen == [("https://api.openai.com/v1/models", {"Authorization": f"Bearer {KEY}"})]


def test_a_model_list_failure_is_explained(store, monkeypatch):
    def unreachable(url, headers):
        raise urllib.error.URLError("refused")
    monkeypatch.setattr(warden, "fetch", unreachable)
    response = player().post("/api/warden/models", json={"provider": "ollama"})
    assert response.status_code == 400
    assert response.json()["detail"] == ("Could not get the list of models. Could not reach the AI service. "
                                         "Check the address and your internet connection.")


def test_too_many_tries_are_slowed_down(store, checked):
    client = player()
    for _ in range(20):
        assert save_openai(client).status_code == 200
    assert save_openai(client).status_code == 429


def test_a_key_that_cannot_be_unlocked_falls_back_to_the_computer_setting(store, checked):
    client = player()
    save_openai(client)
    store.db.run("UPDATE wardens SET api_key = 'dpapi:AAAA'")
    status = client.get("/api/warden").json()
    assert status["mine"]["key_lost"] is True
    assert status["active"]["source"] == "computer"


@pytest.mark.parametrize("error, reason", [
    (ServiceError(401), "The AI service refused the API key."),
    (ServiceError(404), "The AI service does not know that model, or the address is wrong."),
    (ServiceError(502), "The AI service is having trouble right now. Try again in a minute."),
    (urllib.error.URLError("refused"), "Could not reach the AI service. Check the address and your internet connection."),
    (ValueError("odd"), "The AI service returned an error (ValueError)."),
])
def test_service_errors_are_explained(error, reason):
    assert llm.explain(error) == reason


def test_a_wrapped_service_error_is_explained():
    try:
        try:
            raise ServiceError(429)
        except ServiceError as inner:
            raise RuntimeError("wrapper") from inner
    except RuntimeError as outer:
        assert "credit has run out" in llm.explain(outer)
