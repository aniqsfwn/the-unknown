from twenty import game
from twenty import settings
from twenty.rules import HINT_AFTER, BadMove

HELP = f"Type a yes/no question, 'guess <thing>' to guess, or 'hint' (once, after {HINT_AFTER} questions)."


def to_turn(line: str) -> dict:
    text = line.strip()
    if text.lower() == "hint":
        return {"action": "hint"}
    if text.lower().startswith("guess "):
        return {"action": "guess", "text": text[6:]}
    return {"action": "ask", "text": text}


def show(lines: list[dict]) -> None:
    for line in lines:
        print(f"  {'You' if line['who'] == 'you' else 'Host'}: {line['text']}")


def play_one(store: game.Store) -> None:
    game_id = store.create()
    view = store.view(game_id)
    print(f"\nI am thinking of something. Its category is {view['category']}. You have {view['max']} questions.")
    print(HELP)
    while view["status"] == "playing":
        ready = " (hint ready)" if view["hint_ready"] else ""
        line = input(f"\n[{view['left']} left{ready}] > ")
        seen = len(view["history"])
        try:
            view = store.play(game_id, to_turn(line))
        except BadMove as err:
            print(f"  {err}")
            continue
        show(view["history"][seen:])
    result = "You won!" if view["status"] == "won" else "You lost."
    print(f"\n{result} The secret was the {view['answer']}.")


def main() -> None:
    print("Twenty Questions" + (" (practice mode: no model, no cost)" if settings.is_fake() else ""))
    store = game.Store()
    try:
        while True:
            play_one(store)
            if input("\nPlay again? (y/n) ").strip().lower() not in ("y", "yes"):
                break
    except (KeyboardInterrupt, EOFError):
        print()
    print("Thanks for playing. Goodbye!")


if __name__ == "__main__":
    main()
