import json
import re

from twenty import knowledge
from twenty import leaderboard
from twenty import rules
from twenty.cases import CASES
from twenty.db import Database, stamp
from twenty.rules import BadMove

VAGUE = {"something", "thing", "things", "stuff", "anything", "special", "normal", "interesting", "weird", "real", "good",
         "bad", "nice", "cool"}
REPEAT_OVERLAP = 0.8
RANKS = [("S", 150), ("A", 115), ("B", 80), ("C", 0)]


def case_for(case_id: str = "001") -> dict:
    if case_id not in CASES:
        raise BadMove("There is no such case file.")
    return CASES[case_id]


def blank() -> dict:
    return {"found": [], "deductions": [], "attempts": {}}


def load(db: Database, game_id: str) -> dict:
    row = db.one("SELECT data FROM investigations WHERE game_id = ?", (game_id,))
    return {**blank(), **json.loads(row["data"])} if row else blank()


def save(db: Database, game_id: str, data: dict) -> None:
    db.run("INSERT INTO investigations (game_id, data) VALUES (?, ?) "
           "ON CONFLICT(game_id) DO UPDATE SET data = excluded.data", (game_id, json.dumps(data)))


def found_ids(data: dict) -> list[str]:
    return [item["source"] for item in data["found"]]


def clue_text(case: dict, secret_id: str, key: str) -> str:
    return case["clues"][secret_id][key]


def deduction_key(case: dict, first: str, second: str) -> str | None:
    return case["deductions"].get((first, second)) or case["deductions"].get((second, first))


def public_state(case: dict, secret_id: str, data: dict) -> dict:
    found = found_ids(data)
    sources = [{"id": source_id, "title": source["title"], "kind": source["kind"], "puzzle": source.get("puzzle"),
                "found": source_id in found} for source_id, source in case["sources"].items()]
    clues = [{"source": item["source"], "title": case["sources"][item["source"]]["title"],
              "text": clue_text(case, secret_id, item["source"]), "at": item["at"]} for item in data["found"]]
    deductions = [{"clues": pair, "title": deduction_key(case, *pair),
                   "text": clue_text(case, secret_id, deduction_key(case, *pair))} for pair in data["deductions"]]
    return {"case": {"id": case["id"], "title": case["title"], "incident": case["incident"]}, "sources": sources,
            "clues": clues, "deductions": deductions, "deductions_total": len(case["deductions"])}


def normal_answer(puzzle: str, answer: str) -> str:
    text = (answer or "").upper()
    if puzzle == "drawer":
        return re.sub(r"\D", "", text)
    if puzzle == "stills":
        return ",".join(re.findall(r"[A-Z]", text))
    return re.sub(r"[^A-Z0-9]", "", text)


def inspect(db: Database, game_id: str, secret_id: str, source_id: str, answer: str | None = None) -> dict:
    case = case_for()
    source = case["sources"].get(source_id)
    if source is None:
        raise BadMove("There is nothing to learn from that.")
    data = load(db, game_id)
    if source_id not in found_ids(data):
        if source["kind"] == "puzzle":
            data["attempts"][source_id] = data["attempts"].get(source_id, 0) + 1
            if normal_answer(source["puzzle"], answer or "") != normal_answer(source["puzzle"], source["answer"]):
                save(db, game_id, data)
                raise BadMove("That is not it. Look again.")
        data["found"].append({"source": source_id, "at": stamp()})
        save(db, game_id, data)
    return {"clue": {"source": source_id, "title": source["title"], "text": clue_text(case, secret_id, source_id)},
            "investigation": public_state(case, secret_id, data)}


def deduce(db: Database, game_id: str, secret_id: str, first: str, second: str) -> dict:
    case = case_for()
    data = load(db, game_id)
    found = found_ids(data)
    if first == second or first not in found or second not in found:
        raise BadMove("Connect two different pieces of evidence you have already found.")
    key = deduction_key(case, first, second)
    if key is None:
        return {"deduction": None, "detail": "These two pieces of evidence do not tell you anything together.",
                "investigation": public_state(case, secret_id, data)}
    pair = sorted([first, second])
    if pair not in data["deductions"]:
        data["deductions"].append(pair)
        save(db, game_id, data)
    return {"deduction": {"clues": pair, "title": key, "text": clue_text(case, secret_id, key)},
            "detail": None, "investigation": public_state(case, secret_id, data)}


def question_insight(question: str, earlier: list[str], category: str) -> dict:
    words = rules.meaningful_words(question)
    lowered = f" {question.lower()} "
    for previous in earlier:
        before = rules.meaningful_words(previous)
        if words and before and len(words & before) / len(words | before) >= REPEAT_OVERLAP:
            return {"kind": "repeat", "line": "You have asked me that already, in other words."}
    if " or " in lowered:
        return {"kind": "compound", "line": "Two questions in one. I can only answer one of them."}
    if not words or words & VAGUE:
        return {"kind": "broad", "line": "That will not narrow things much."}
    pool = [secret["id"] for secret in rules.SECRETS if secret["category"] == category]
    if len({knowledge.answer(secret_id, question) for secret_id in pool}) > 1:
        return {"kind": "sharp", "line": "A sharper question. That divides the possibilities."}
    return {"kind": "steady", "line": "Noted."}


def wrong_guesses(view: dict) -> int:
    guesses = [entry for entry in view["history"] if entry["who"] == "you" and entry["kind"] == "guess"]
    return len(guesses) - (1 if view["status"] == "won" else 0)


def rank_for(score: int) -> str:
    return next(rank for rank, floor in RANKS if score >= floor)


def report(db: Database, game_id: str, secret_id: str, view: dict) -> dict:
    if view["status"] == "playing":
        raise BadMove("The case is still open.")
    case = case_for()
    data = load(db, game_id)
    state = public_state(case, secret_id, data)
    puzzles = [source for source in state["sources"] if source["kind"] == "puzzle"]
    solved = sum(source["found"] for source in puzzles)
    wrong = wrong_guesses(view)
    won = view["status"] == "won"
    score = 0
    if won:
        score = max(0, view["left"] * 5 + len(state["clues"]) * 8 + solved * 10 + len(state["deductions"]) * 5
                    - wrong * 10 - (10 if view.get("hinted") else 0))
    return {"status": view["status"], "answer": view["answer"], "used": view["used"], "max": view["max"],
            "hinted": bool(view.get("hinted")), "wrong_guesses": wrong, "clues_found": len(state["clues"]),
            "clues_total": len(state["sources"]), "puzzles_solved": solved, "puzzles_total": len(puzzles),
            "deductions": len(state["deductions"]), "deductions_total": state["deductions_total"],
            "questions_asked": sum(1 for entry in view["history"] if entry["who"] == "you" and entry["kind"] == "ask"),
            "score": score, "rank": rank_for(score) if won else None,
            "points": leaderboard.points(view["used"]) if won else 0, "clues": state["clues"],
            "deduction_list": state["deductions"]}
