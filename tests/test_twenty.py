import os

os.environ["LLM_PROVIDER"] = "fake"
os.environ["LLM_MODEL"] = "fake"

import pytest
from fastapi.testclient import TestClient

from twenty import game
from twenty import llm
from twenty import api
from twenty import report
from twenty import rules
from twenty import settings
from twenty.meter import meter
from twenty.models import Hint, Reply

LOCAL = "http://127.0.0.1:8401"
QUESTION = "Does it live in the sea?"


@pytest.fixture
def store(monkeypatch):
    fresh = game.Store()
    monkeypatch.setattr(api, "store", fresh)
    return fresh


@pytest.fixture
def client(store):
    return TestClient(api.app, base_url=LOCAL)


def start(client, store, secret_id="elephant") -> str:
    return store.create(secret_id)


def ask_many(client, game_id, count):
    response = None
    for _ in range(count):
        response = client.post(f"/games/{game_id}/ask", json={"text": QUESTION})
    return response


def test_foreign_host_or_origin_is_refused(client):
    assert client.get("/api/health").json() == {"game": "The Unknown"}
    assert client.get("/", headers={"host": "evil.example"}).status_code == 400
    assert client.post("/games", headers={"origin": "https://evil.example"}).status_code == 403
    assert client.post("/games", headers={"origin": LOCAL}).status_code == 200


def test_guess_forms():
    assert rules.is_correct("elephant", "an Elephant!")
    assert rules.is_correct("bicycle", "the bike")
    assert rules.is_correct("penguin", "Penguins")
    assert not rules.is_correct("elephant", "elephant seal")


def test_trunk_question_is_answered_yes(client, store):
    game_id = start(client, store)
    view = client.post(f"/games/{game_id}/ask", json={"text": "Does it have a trunk?"}).json()
    assert view["history"][-1] == {"who": "host", "kind": "ask", "text": "yes"}
    assert view["used"] == 1


def test_secret_never_in_response_while_playing(client, store):
    game_id = start(client, store)
    responses = [client.get(f"/games/{game_id}"), client.get("/games/latest")]
    responses.append(client.post(f"/games/{game_id}/guess", json={"text": "penguin"}))
    responses.append(ask_many(client, game_id, 10))
    responses.append(client.post(f"/games/{game_id}/hint"))
    for response in responses:
        assert response.json()["status"] == "playing"
        assert response.json()["answer"] is None
        assert "elephant" not in response.text.lower()


def test_wrong_guess_costs_and_right_guess_wins(client, store):
    game_id = start(client, store)
    wrong = client.post(f"/games/{game_id}/guess", json={"text": "a penguin"}).json()
    assert wrong["used"] == 1
    assert wrong["history"][-1]["text"] == "No, that is not it."
    assert wrong["status"] == "playing"
    right = client.post(f"/games/{game_id}/guess", json={"text": "an Elephant!"}).json()
    assert right["used"] == 2
    assert right["status"] == "won"
    assert right["answer"] == "elephant"


def test_twenty_questions_lose_and_further_moves_are_refused(client, store):
    game_id = start(client, store)
    playing = ask_many(client, game_id, 19).json()
    assert playing["status"] == "playing"
    lost = ask_many(client, game_id, 1).json()
    assert lost["status"] == "lost"
    assert lost["used"] == 20
    assert lost["answer"] == "elephant"
    assert lost["history"][-1]["text"] == "Out of questions. It was the elephant."
    refused = client.post(f"/games/{game_id}/guess", json={"text": "elephant"})
    assert refused.status_code == 409
    assert "over" in refused.json()["detail"]


def test_hint_refused_early_works_once_and_is_replaced_if_it_names_the_secret(client, store, monkeypatch):
    game_id = start(client, store)
    early = client.post(f"/games/{game_id}/hint")
    assert early.status_code == 409
    assert "unlocks" in early.json()["detail"]
    ready = ask_many(client, game_id, 10).json()
    assert ready["hint_ready"]
    monkeypatch.setattr(llm, "ask_json", lambda system, user, shape, tries=2: Hint(hint="It is an elephant."))
    view = client.post(f"/games/{game_id}/hint").json()
    hint = view["history"][-1]["text"]
    assert not rules.mentions_secret("elephant", hint)
    assert hint.rstrip(".").lower() in [fact.lower() for fact in rules.BY_ID["elephant"]["facts"]]
    assert view["used"] == 11
    assert not view["hint_ready"]
    again = client.post(f"/games/{game_id}/hint")
    assert again.status_code == 409
    assert "already" in again.json()["detail"]


def test_failing_model_answers_unclear(client, store, monkeypatch):
    monkeypatch.setattr(llm, "ask", lambda system, user: "I think so, maybe!")
    with pytest.raises(llm.BadReply):
        llm.ask_json("The secret is elephant.", "Is it big?", Reply)
    game_id = start(client, store)
    response = client.post(f"/games/{game_id}/ask", json={"text": "Is it big?"})
    assert response.status_code == 200
    assert response.json()["history"][-1]["text"] == "unclear"


def test_bad_json_from_model_is_unclear(client, store, monkeypatch):
    monkeypatch.setattr(llm, "ask", lambda system, user: '{"answer": "probably"}')
    game_id = start(client, store)
    assert client.post(f"/games/{game_id}/ask", json={"text": "Is it big?"}).json()["history"][-1]["text"] == "unclear"


def test_short_or_long_question_is_refused(client, store):
    game_id = start(client, store)
    assert client.post(f"/games/{game_id}/ask", json={"text": "a"}).status_code == 422
    assert client.post(f"/games/{game_id}/ask", json={"text": "a" * 201}).status_code == 422
    with pytest.raises(rules.BadMove):
        store.play(game_id, {"action": "ask", "text": "a"})
    with pytest.raises(rules.BadMove):
        store.play(game_id, {"action": "ask", "text": "a" * 201})
    assert client.get(f"/games/{game_id}").json()["used"] == 0


def test_unknown_game_is_404(client):
    assert client.get("/games/nope").status_code == 404


def test_every_model_call_is_metered():
    first = len(meter.calls)
    llm.ask_json("The secret is elephant.", "Does it have a trunk?", Reply)
    assert len(meter.calls) == first + 1
    assert meter.calls[-1].input_tokens == 0


def test_prices_come_from_env(monkeypatch):
    monkeypatch.delenv("OPENAI_PRICE_INPUT_PER_M", raising=False)
    monkeypatch.delenv("OPENAI_PRICE_OUTPUT_PER_M", raising=False)
    assert settings.prices() is None
    monkeypatch.setenv("OPENAI_PRICE_INPUT_PER_M", "0.4")
    monkeypatch.setenv("OPENAI_PRICE_OUTPUT_PER_M", "1.6")
    assert settings.prices() == {"input": 0.4, "output": 1.6}
    monkeypatch.setenv("OPENAI_PRICE_OUTPUT_PER_M", "cheap")
    with pytest.raises(RuntimeError):
        settings.prices()


def test_report_plays_scripted_games_and_saves_files(monkeypatch, tmp_path):
    monkeypatch.setattr(report, "ROOT", tmp_path)
    monkeypatch.setattr(report, "prices", lambda: {"input": 1.0, "output": 2.0})
    report.main(["--runs", "2", "--yes"])
    saved = sorted(path.suffix for path in (tmp_path / "reports").iterdir())
    assert saved == [".csv", ".md"]
    text = next((tmp_path / "reports").glob("*.md")).read_text(encoding="utf-8")
    assert "Games played: 2 (2 won)" in text
    assert "Model calls: 19.0" in text


def test_view_reports_hint_rule_and_use(client, store):
    game_id = start(client, store)
    view = client.get(f"/games/{game_id}").json()
    assert view["hint_after"] == rules.HINT_AFTER
    assert view["hinted"] is False
    ask_many(client, game_id, rules.HINT_AFTER)
    assert client.post(f"/games/{game_id}/hint").json()["hinted"] is True
