import sqlite3
import threading
import uuid
from pathlib import Path

from langgraph.checkpoint.sqlite import SqliteSaver

from twenty import graph
from twenty import rules
from twenty.db import Database, stamp
from twenty.rules import BadMove


class NoGame(Exception):
    pass


class Store:
    def __init__(self, database: Database | None = None, checkpoints: str | Path = ":memory:"):
        self.db = database or Database()
        if str(checkpoints) != ":memory:":
            Path(checkpoints).parent.mkdir(parents=True, exist_ok=True)
        saver = SqliteSaver(sqlite3.connect(str(checkpoints), check_same_thread=False))
        saver.setup()
        self.graph = graph.build_graph(saver)
        self.locks: dict[str, threading.Lock] = {}
        self.locks_guard = threading.Lock()

    def create(self, secret_id: str | None = None, owner: int | None = None) -> str:
        secret_id = secret_id or rules.pick_secret()
        if secret_id not in rules.BY_ID:
            raise BadMove(f"Unknown secret: {secret_id}")
        game_id = uuid.uuid4().hex
        self.db.run("INSERT INTO games (id, user_id, secret_id, created_at) VALUES (?, ?, ?, ?)",
                    (game_id, owner, secret_id, stamp()))
        return game_id

    def latest(self, owner: int | None = None, playing: bool = False) -> str | None:
        where = "user_id IS NULL" if owner is None else "user_id = ?"
        params = () if owner is None else (owner,)
        status = " AND status = 'playing'" if playing else ""
        row = self.db.one(f"SELECT id FROM games WHERE {where}{status} ORDER BY created_at DESC, rowid DESC LIMIT 1",
                          params)
        return row["id"] if row else None

    def game(self, game_id: str, owner: int | None = None) -> sqlite3.Row:
        row = self.db.one("SELECT * FROM games WHERE id = ?", (game_id,))
        if row is None or row["user_id"] != owner:
            raise NoGame("There is no game with that id.")
        return row

    def lock(self, game_id: str, owner: int | None = None) -> threading.Lock:
        self.game(game_id, owner)
        with self.locks_guard:
            return self.locks.setdefault(game_id, threading.Lock())

    def config(self, game_id: str) -> dict:
        return {"configurable": {"thread_id": game_id}}

    def state(self, game_id: str, owner: int | None = None) -> dict:
        self.game(game_id, owner)
        return self.graph.get_state(self.config(game_id)).values

    def check(self, game_id: str, turn: dict, owner: int | None = None) -> None:
        state = self.state(game_id, owner)
        if state.get("status") in ("won", "lost"):
            raise BadMove("This game is over. Start a new one.")
        if turn.get("action") not in ("ask", "guess", "hint"):
            raise BadMove("A move is ask, guess or hint.")
        if turn["action"] != "hint":
            return
        if state.get("hinted"):
            raise BadMove("You have already used your hint.")
        if state.get("used", 0) < rules.HINT_AFTER:
            raise BadMove(f"The hint unlocks after {rules.HINT_AFTER} questions.")

    def play(self, game_id: str, turn: dict, owner: int | None = None) -> dict:
        self.check(game_id, turn, owner)
        if turn["action"] != "hint":
            turn = {"action": turn["action"], "text": rules.clean_line(turn.get("text", ""))}
        self.graph.invoke({"turn": turn, "secret_id": self.game(game_id, owner)["secret_id"]}, self.config(game_id))
        self.record(game_id, owner)
        return self.view(game_id, owner)

    def record(self, game_id: str, owner: int | None) -> None:
        state = self.state(game_id, owner)
        status = state.get("status", "playing")
        self.db.run("UPDATE games SET status = ?, used = ?, hinted = ?, finished_at = ? WHERE id = ?",
                    (status, state.get("used", 0), int(state.get("hinted", False)),
                     None if status == "playing" else stamp(), game_id))

    def view(self, game_id: str, owner: int | None = None) -> dict:
        state = self.state(game_id, owner)
        secret = rules.BY_ID[self.game(game_id, owner)["secret_id"]]
        used, status = state.get("used", 0), state.get("status", "playing")
        over = status != "playing"
        return {"id": game_id, "category": secret["category"], "history": state.get("history", []), "used": used,
                "max": rules.MAX_QUESTIONS, "left": rules.MAX_QUESTIONS - used, "status": status,
                "hint_ready": not over and not state.get("hinted", False) and used >= rules.HINT_AFTER,
                "hinted": state.get("hinted", False), "hint_after": rules.HINT_AFTER,
                "answer": secret["name"] if over else None}

    def secret(self, game_id: str, owner: int | None = None) -> str:
        return self.game(game_id, owner)["secret_id"]

    def history(self, owner: int, limit: int = 20) -> list[dict]:
        rows = self.db.all("SELECT * FROM games WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?",
                           (owner, limit))
        return [{"id": row["id"], "category": rules.BY_ID[row["secret_id"]]["category"], "status": row["status"],
                 "used": row["used"], "hinted": bool(row["hinted"]), "created_at": row["created_at"],
                 "finished_at": row["finished_at"],
                 "answer": rules.BY_ID[row["secret_id"]]["name"] if row["status"] != "playing" else None}
                for row in rows]
