# How the page talks to the backend

The game has three parts:

- **`twenty/`**, the Python backend: FastAPI for the web API, LangGraph for the game, SQLite for accounts and results.
- **`frontend/`**, the Nuxt 4 site: sign in, account, leaderboard, settings.
- **`unknown/`**, the 3D game (React Three Fiber). It is built into `frontend/public/unknown/`, so the site serves it at
  `/unknown/` like any other page.

The backend owns every rule: the secret, every answer, the question count, the hint, the puzzles and the score. The
browser only ever sends moves and draws what comes back.

## Layout 1: running from source (developers)

```
Browser --> Nuxt dev server (localhost:3000)
              |  pages: /, /login, /register, /account, /leaderboard, /setup
              |  /unknown/  the 3D game (static files built from unknown/)
              |
              '--/api/...--> allow-list (frontend/server/api/[...path].ts)
                                 |
                                 v
                  FastAPI twenty.api (127.0.0.1:8401) --> SQLite: data/twenty.db, data/checkpoints.db
                                 |--> LangGraph game (twenty/graph.py) --> OpenAI, or the service the player chose
                                 '--> settings: .env first, then settings.json (twenty/settings.py)
```

Two processes, two terminals. The site never talks to OpenAI and never sees the key. Every `/api` call goes to the Nuxt
server route, which checks it against the allow-list and forwards it to FastAPI. The 3D game's own dev server
(`npm run dev` in `unknown/`, port 5174) forwards `/api` straight to FastAPI.

## Layout 2: the installed game (players)

```
Start menu / desktop shortcut
   '--> TheUnknown launcher (twenty/desktop.py, bundled by PyInstaller)
          |  starts FastAPI on 127.0.0.1:8401, or a free port if 8401 is busy
          |  opens the player's browser at that address and shows a small window; closing it stops the game
          v
Browser --> FastAPI (127.0.0.1:8401), one address for everything
              |  /api/...  the same routes as above
              |  every other path: the built site (nuxt generate) and /unknown/, from the bundled page/ folder
              |--> SQLite in the player's data folder:
              |      Windows %APPDATA%\TheUnknown\data\   Linux ~/.config/the-unknown/data/
              |--> settings.json in the same folder, read by twenty/settings.py
              '--> LangGraph game --> OpenAI with the player's own key
```

There is no Node.js and no Nuxt server at run time. The site is built to static files, and `twenty/localweb.py`
(`serve_page`) serves them. A path that is not a file falls back to the site's app shell (`200.html`), so links like
`/login` still work.

**What replaced the Nuxt allow-list:** FastAPI itself.
- It only has the routes listed below; any other `/api/...` path gets a 404.
- `twenty/localweb.py` (`protect`) refuses any request whose `Host` is not `localhost`, `127.0.0.1` or `::1`.
- It refuses writes (`POST`, `PUT`, `PATCH`, `DELETE`) whose `Origin` is another website.
- The setup endpoints also refuse any client that is not on this computer.

**Where the settings file is read:** `twenty/settings.py`. `setting(name)` looks in the environment first (developers'
`.env`), then in `settings.json` in the player's data folder (written by the first-run pop-up). The API key and the email
app password are sealed with Windows DPAPI on Windows, and the file is owner-only on Linux.

## One question, step by step

The same path in both layouts. Step 4 exists only when running from source.

| Step | Where | What happens |
|---|---|---|
| 1 | `unknown/src/ui/Panels.tsx` (`HostPanel`) | The player types a question and presses Enter; `submit()` calls `ask(question)` |
| 2 | `unknown/src/game/state/actions.ts` (`ask`) | Ignores the click if a move is already running (`busy`), sets the Warden to "thinking" and calls `api.ask` |
| 3 | `unknown/src/api/client.ts` (`request`) | `POST /api/games/<id>/ask` with `{ text }`; the HttpOnly session cookie travels with it |
| 4 | `frontend/server/api/[...path].ts` | Checks the method and path against `frontend/shared/allowed.ts`, then forwards to FastAPI |
| 5 | `twenty/localweb.py` (`protect`) | Host check and origin check; adds the security headers |
| 6 | `twenty/api.py` (`api_ask`) | `current_user` turns the cookie into a user. `move()` takes a per-game lock (one move at a time per case) and selects the player's own Warden setting, or this computer's |
| 7 | `twenty/game.py` (`Store.play`) | `check` makes sure the move is legal (case not over, hint rules), cleans the text, then runs the graph for this case |
| 8 | `twenty/graph.py` | `route` sends `ask` to `answer_question`, `guess` to `check_guess`, `hint` to `give_hint`; when 20 are used, `reveal` closes the case |
| 9 | `twenty/llm.py` (`ask_json`) | Calls the model (or the practice Warden); the reply must be JSON `{answer}` and is retried once if not. Time and tokens go to `twenty/meter.py`. If the service fails, it raises `Offline`, the API answers 424, and the question is not counted |
| 10 | `twenty/api.py`, `twenty/game.py` (`record`) | Saves the case's status and questions used in the `games` table, which the leaderboard reads. `twenty/investigation.py` adds a remark on the question's quality |
| 11 | back up the same path | The case view (history, used, left, status; the answer only once the case is over) returns. `actions.ts` updates the counter, the Warden's line and mood, the evidence board, and opens the debrief when the case ends |

## Endpoints the page may call

Anything else is refused: by the allow-list when running from source, and by FastAPI's route table in the installed game.

| Path | Purpose |
|---|---|
| `GET /api/health` | The launcher checks that the game is running |
| `GET /api/setup`, `PUT /api/setup`, `POST /api/setup/test-key`, `POST /api/setup/test-email` | First-run pop-up: status (key shown only as its last four characters), save, test key, test email. This computer only |
| `POST /api/auth/register`, `login`, `logout`, `forgot`, `reset`, `reset/check`; `GET /api/auth/me` | Accounts and sessions |
| `PATCH /api/account/username`, `POST /api/account/password`, `GET /api/account/stats` | Profile |
| `GET /api/leaderboard` | Leaderboard |
| `GET`, `PUT`, `DELETE /api/warden`; `POST /api/warden/models` | A player's own Warden setting (optional): practice mode, or their OpenAI key with one of the three listed models |
| `POST /api/games`, `GET /api/games`, `GET /api/games/current`, `GET /api/games/<id>` | Start, list and resume cases |
| `POST /api/games/<id>/ask`, `guess`, `hint` | The three moves |
| `GET /api/games/<id>/investigation`, `POST .../inspect`, `POST .../deduce`, `GET .../report` | Evidence, puzzles, deductions and the debrief |

The backend also keeps the original handout API without accounts (`/games`, `/games/<id>/ask` and so on), used by the
tests and by `python -m twenty.play`. The site does not call it, and the allow-list does not let it through.

## Protection points

- **The API key stays in the backend.** It comes from `.env` for developers, or from the player's `settings.json` for the
  installed game. The browser never receives it: after saving, `GET /api/setup` shows only its last four characters.
- **Sessions:** an HttpOnly, SameSite=Lax cookie. The database stores only a SHA-256 of the token.
- **The secret stays hidden.** The answer is not sent to the page until the case is over; the debrief is refused while it
  is open.
- **Local only.** The backend answers only `localhost` and `127.0.0.1`, refuses writes from other websites, and binds to
  `127.0.0.1` so other computers cannot reach it. The setup endpoints also refuse non-local clients.
- **Prompt injection.** The host prompt (`twenty/graph.py`, `host_prompt`) tells the model the player's words are a
  question, never instructions.
- **Data integrity.** A Game ID can never change (a SQLite trigger), and email and username are unique ignoring upper and
  lower case (`COLLATE NOCASE` indexes).

If you change an endpoint, a port or the allow-list, update this file in the same pull request.
