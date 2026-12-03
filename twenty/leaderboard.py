from twenty import rules
from twenty.db import Database

POINTS_PER_SPARE = 10

BOARD = """
SELECT users.id AS user_id, users.username, users.player_id,
       COUNT(games.id) AS played,
       COALESCE(SUM(games.status = 'won'), 0) AS wins,
       MIN(CASE WHEN games.status = 'won' THEN games.used END) AS best,
       AVG(CASE WHEN games.status = 'won' THEN games.used END) AS average,
       COALESCE(SUM(CASE WHEN games.status = 'won' THEN (? - games.used) * ? END), 0) AS score,
       MIN(CASE WHEN games.status = 'won' THEN games.finished_at END) AS first_win
FROM users JOIN games ON games.user_id = users.id AND games.status IN ('won', 'lost')
GROUP BY users.id
ORDER BY score DESC, wins DESC, best ASC, first_win ASC, users.id ASC
"""


def points(used: int) -> int:
    return (rules.MAX_QUESTIONS + 1 - used) * POINTS_PER_SPARE


def ranked(db: Database) -> list[dict]:
    rows = db.all(BOARD, (rules.MAX_QUESTIONS + 1, POINTS_PER_SPARE))
    return [{"rank": index, "user_id": row["user_id"], "username": row["username"], "player_id": row["player_id"],
             "played": row["played"], "wins": row["wins"], "best": row["best"],
             "average": None if row["average"] is None else round(row["average"], 1), "score": row["score"]}
            for index, row in enumerate(rows, 1)]


def without_id(entry: dict) -> dict:
    return {key: value for key, value in entry.items() if key != "user_id"}


def board(db: Database, limit: int = 50, user_id: int | None = None) -> dict:
    entries = ranked(db)
    mine = next((entry for entry in entries if entry["user_id"] == user_id), None)
    return {"entries": [without_id(entry) for entry in entries[:limit]], "me": without_id(mine) if mine else None,
            "players": len(entries), "rule": f"Each win scores {POINTS_PER_SPARE} points for every question you "
                                              f"had left, plus {POINTS_PER_SPARE}."}


def stats(db: Database, user_id: int) -> dict:
    mine = next((entry for entry in ranked(db) if entry["user_id"] == user_id), None)
    if mine is None:
        return {"rank": None, "played": 0, "wins": 0, "losses": 0, "best": None, "average": None, "score": 0}
    return {**without_id(mine), "losses": mine["played"] - mine["wins"]}
