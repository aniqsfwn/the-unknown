import json
import os
import socket
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

PREFERRED_PORT = 8401
START_TIMEOUT = 60
BACKGROUND = "#0b0d12"
TEXT = "#eadfca"
MUTED = "#9a9284"
ACCENT = "#e3a857"


def port_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        try:
            probe.bind(("127.0.0.1", port))
        except OSError:
            return False
        return True


def any_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def our_game_at(port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=2) as response:
            return json.loads(response.read(200)).get("game") == "The Unknown"
    except Exception:
        return False


def port_file() -> Path:
    from twenty import settings
    return settings.data_dir() / "running.port"


def running_port() -> int | None:
    candidates = [PREFERRED_PORT]
    try:
        candidates.insert(0, int(port_file().read_text(encoding="utf-8").strip()))
    except (OSError, ValueError):
        pass
    return next((port for port in candidates if our_game_at(port)), None)


def log_to_file() -> Path:
    from twenty import settings
    folder = settings.data_dir() / "logs"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "game.log"
    if sys.stdout is None or sys.stderr is None:
        stream = open(path, "a", encoding="utf-8", buffering=1)
        sys.stdout = sys.stdout or stream
        sys.stderr = sys.stderr or stream
    return path


def start_server(port: int):
    import uvicorn
    from twenty.api import app
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    deadline = time.monotonic() + START_TIMEOUT
    while time.monotonic() < deadline:
        if our_game_at(port):
            return server, thread
        if not thread.is_alive():
            break
        time.sleep(0.25)
    raise RuntimeError("The game server did not start. Details are in the game log.")


def asset(name: str) -> Path:
    from twenty import settings
    return settings.ROOT / ("assets" if settings.FROZEN else "installer/assets") / name


def show_window(url: str, failure: str | None = None) -> None:
    import tkinter as tk
    from tkinter import font
    root = tk.Tk()
    root.title("The Unknown")
    root.configure(bg=BACKGROUND, padx=28, pady=22)
    root.resizable(False, False)
    try:
        if os.name == "nt":
            root.iconbitmap(str(asset("the-unknown.ico")))
        else:
            root.iconphoto(True, tk.PhotoImage(file=str(asset("the-unknown.png"))))
    except Exception:
        pass
    title = font.Font(family="Georgia", size=20)
    body = font.Font(family="Segoe UI" if os.name == "nt" else "DejaVu Sans", size=10)
    tk.Label(root, text="The Unknown", font=title, fg=TEXT, bg=BACKGROUND).pack(anchor="w")
    if failure:
        tk.Label(root, text=failure, font=body, fg="#ef7b62", bg=BACKGROUND, wraplength=360, justify="left").pack(anchor="w", pady=(10, 14))
    else:
        tk.Label(root, text=f"The game is running at {url}", font=body, fg=TEXT, bg=BACKGROUND).pack(anchor="w", pady=(8, 2))
        tk.Label(root, text="Keep this window open while you play. Closing it stops the game.", font=body, fg=MUTED,
                 bg=BACKGROUND, wraplength=360, justify="left").pack(anchor="w", pady=(0, 16))
    row = tk.Frame(root, bg=BACKGROUND)
    row.pack(anchor="w")
    if not failure:
        tk.Button(row, text="Open the game", command=lambda: webbrowser.open(url), bg=ACCENT, fg=BACKGROUND, relief="flat",
                  activebackground="#ffd9a0", padx=14, pady=6, font=body).pack(side="left", padx=(0, 10))
    tk.Button(row, text="Stop the game" if not failure else "Close", command=root.destroy, bg="#1d2129", fg=TEXT,
              relief="flat", activebackground="#2a2f38", activeforeground=TEXT, padx=14, pady=6, font=body).pack(side="left")
    root.protocol("WM_DELETE_WINDOW", root.destroy)
    root.mainloop()


def wait_in_console(url: str) -> None:
    print(f"The Unknown is running at {url}. Press Ctrl+C to stop the game.", flush=True)
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass


def main() -> None:
    log = log_to_file()
    already = running_port()
    if already:
        webbrowser.open(f"http://127.0.0.1:{already}/")
        return
    port = PREFERRED_PORT if port_free(PREFERRED_PORT) else any_free_port()
    url = f"http://127.0.0.1:{port}"
    os.environ["APP_URL"] = url
    try:
        server, thread = start_server(port)
    except Exception as err:
        print(f"Could not start the game: {err!r}", file=sys.stderr, flush=True)
        try:
            show_window(url, f"The game could not start. The details are in {log}.")
        except Exception:
            pass
        sys.exit(1)
    port_file().write_text(str(port), encoding="utf-8")
    webbrowser.open(f"{url}/")
    try:
        show_window(url)
    except Exception:
        wait_in_console(url)
    server.should_exit = True
    thread.join(timeout=8)
    port_file().unlink(missing_ok=True)


if __name__ == "__main__":
    main()
