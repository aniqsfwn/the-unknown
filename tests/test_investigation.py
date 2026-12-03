import pytest
from fastapi.testclient import TestClient

from twenty import accounts
from twenty import game
from twenty import investigation
from twenty import api
from twenty import rules
from twenty.cases import CASE_001

LOCAL = "http://127.0.0.1:8401"
PASSWORD = "lantern-42"


@pytest.fixture
def store(monkeypatch):
    fresh = game.Store()
    monkeypatch.setattr(api, "store", fresh)
    return fresh


def player(name="holmes") -> TestClient:
    client = TestClient(api.app, base_url=LOCAL)
    client.post("/api/auth/register", json={"email": f"{name}@example.com", "username": name, "password": PASSWORD})
    return client


def start(store, client, secret="telescope") -> str:
    user = accounts.user_for_session(store.db, client.cookies.get(api.SESSION_COOKIE))
    return store.create(secret, owner=user["id"])


def test_no_clue_or_deduction_names_its_subject():
    for secret in rules.SECRETS:
        texts = CASE_001["clues"][secret["id"]]
        assert set(texts) == set(CASE_001["sources"]) | set(CASE_001["deductions"].values())
        for text in texts.values():
            assert not rules.mentions_secret(secret["id"], text), (secret["id"], text)


def test_free_clue_is_revealed_and_remembered(store):
    client = player()
    game_id = start(store, client)
    first = client.post(f"/api/games/{game_id}/inspect", json={"source": "intake_photo"}).json()
    assert first["clue"]["text"] == CASE_001["clues"]["telescope"]["intake_photo"]
    again = client.get(f"/api/games/{game_id}/investigation").json()
    assert [clue["source"] for clue in again["clues"]] == ["intake_photo"]
    assert "telescope" not in str(again).lower()
    assert client.get(f"/api/games/{game_id}").json()["used"] == 0


def test_puzzle_clues_need_the_right_solution(store):
    client = player()
    game_id = start(store, client)
    assert client.post(f"/api/games/{game_id}/inspect", json={"source": "witness_statement", "answer": "1234"}).status_code == 409
    assert client.post(f"/api/games/{game_id}/inspect", json={"source": "witness_statement"}).status_code == 409
    assert client.post(f"/api/games/{game_id}/inspect", json={"source": "witness_statement", "answer": "04:17"}).status_code == 200
    assert client.post(f"/api/games/{game_id}/inspect", json={"source": "lab_analysis", "answer": "k 47"}).status_code == 200
    assert client.post(f"/api/games/{game_id}/inspect", json={"source": "movement_log", "answer": "A,B,C,D"}).status_code == 409
    assert client.post(f"/api/games/{game_id}/inspect", json={"source": "movement_log", "answer": "c a d b"}).status_code == 200
    state = client.get(f"/api/games/{game_id}/investigation").json()
    assert sum(source["found"] for source in state["sources"]) == 3


def test_deductions_need_two_found_clues_that_connect(store):
    client = player()
    game_id = start(store, client)
    early = client.post(f"/api/games/{game_id}/deduce", json={"first": "intake_photo", "second": "lab_analysis"})
    assert early.status_code == 409
    client.post(f"/api/games/{game_id}/inspect", json={"source": "intake_photo"})
    client.post(f"/api/games/{game_id}/inspect", json={"source": "field_report"})
    client.post(f"/api/games/{game_id}/inspect", json={"source": "lab_analysis", "answer": "K-47"})
    loose = client.post(f"/api/games/{game_id}/deduce", json={"first": "intake_photo", "second": "field_report"}).json()
    assert loose["deduction"] is None and loose["detail"]
    linked = client.post(f"/api/games/{game_id}/deduce", json={"first": "lab_analysis", "second": "intake_photo"}).json()
    assert linked["deduction"]["title"] == "Profile"
    assert linked["deduction"]["text"] == CASE_001["clues"]["telescope"]["Profile"]
    assert len(linked["investigation"]["deductions"]) == 1


def test_investigation_is_private(store):
    owner, stranger = player("owner"), player("stranger")
    game_id = start(store, owner)
    assert stranger.get(f"/api/games/{game_id}/investigation").status_code == 404
    assert stranger.post(f"/api/games/{game_id}/inspect", json={"source": "intake_photo"}).status_code == 404
    assert TestClient(api.app, base_url=LOCAL).get(f"/api/games/{game_id}/investigation").status_code == 401


def test_ask_returns_an_insight_without_the_secret(store):
    client = player()
    game_id = start(store, client)
    response = client.post(f"/api/games/{game_id}/ask", json={"text": "Is it used at night?"}).json()
    assert response["insight"]["kind"] in ("sharp", "steady") and response["answer"] is None
    repeat = client.post(f"/api/games/{game_id}/ask", json={"text": "Is it used at night?"}).json()
    assert repeat["insight"]["kind"] == "repeat"


@pytest.mark.parametrize("question, kind", [
    ("Is it something?", "broad"),
    ("Is it big or small?", "compound"),
    ("Does it have strings?", "sharp"),
])
def test_question_insight_kinds(question, kind):
    assert investigation.question_insight(question, [], "object")["kind"] == kind


def test_report_only_after_the_case_closes_and_ranks_the_win(store):
    client = player()
    game_id = start(store, client)
    assert client.get(f"/api/games/{game_id}/report").status_code == 409
    for source, answer in [("intake_photo", None), ("field_report", None), ("lab_analysis", "K-47"),
                           ("witness_statement", "0417"), ("movement_log", "C,A,D,B")]:
        client.post(f"/api/games/{game_id}/inspect", json={"source": source, "answer": answer})
    client.post(f"/api/games/{game_id}/deduce", json={"first": "intake_photo", "second": "lab_analysis"})
    client.post(f"/api/games/{game_id}/guess", json={"text": "umbrella"})
    client.post(f"/api/games/{game_id}/guess", json={"text": "a telescope"})
    report = client.get(f"/api/games/{game_id}/report").json()
    assert report["status"] == "won" and report["answer"] == "telescope"
    assert (report["wrong_guesses"], report["clues_found"], report["puzzles_solved"], report["deductions"]) == (1, 5, 3, 1)
    assert report["score"] == 18 * 5 + 5 * 8 + 3 * 10 + 1 * 5 - 10
    assert report["rank"] == "S"


def test_report_for_a_lost_case_has_no_rank(store):
    client = player()
    game_id = start(store, client)
    for _ in range(rules.MAX_QUESTIONS):
        client.post(f"/api/games/{game_id}/ask", json={"text": "Is it here?"})
    report = client.get(f"/api/games/{game_id}/report").json()
    assert report["status"] == "lost" and report["rank"] is None and report["answer"] == "telescope"
