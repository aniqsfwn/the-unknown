# Developing The Unknown

This is for people who work on the code. Players install the game from the Releases page instead (see `README.md`).

## Getting the code

- **Collaborator:** the owner adds you under Settings, Collaborators. Accept the invitation, then `git clone <repo-url>`.
- **Outside contributor:** fork the repository on GitHub, clone your fork, and open a pull request to the original.

## Run it from source

You need **Python 3.12** and **Node.js 22 LTS** (20 or newer works). There is no database server and no Docker: the game
uses an embedded SQLite file in `data/`. Run everything from the project folder; the game needs two terminal windows.

1. **Copy the settings template.** Never share or commit `.env`.

   | Windows (PowerShell) | Linux |
   |---|---|
   | `Copy-Item .env.example .env` | `cp .env.example .env` |

   Set `LLM_API_KEY=` to your OpenAI key; the model defaults to `gpt-6-luna` (change it with `LLM_MODEL=`).
   - To play without a key or cost, set `LLM_PROVIDER=fake` (the practice Warden).
   - If you leave all three empty, the game opens the same first-run pop-up players see, and saves your key in
     `settings.json` in your user data folder.
   - To try **Forgot password** without a mail server, set `MAIL_OUTBOX=true`. Reset emails are then saved as `.eml`
     files in `data/outbox/`.

2. **Install the backend once.**

   | Windows (PowerShell) | Linux |
   |---|---|
   | `py -3.12 -m venv .venv` | `python3.12 -m venv .venv` |
   | `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` | `.venv/bin/python -m pip install -r requirements.txt` |

   A conda environment works too: `conda create -n game python=3.12`, then `pip install -r requirements.txt` inside it.

3. **Terminal 1:** start the backend on http://127.0.0.1:8401.

   | Windows (PowerShell) | Linux |
   |---|---|
   | `.\.venv\Scripts\python.exe -m twenty.api` | `.venv/bin/python -m twenty.api` |

4. **Terminal 2:** start the site (run `npm install` the first time).

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open **http://localhost:3000**, create an account, and press **Begin investigation**.

The 3D game is already built into `frontend/public/unknown/`. To work on it with hot reload, also run `npm install` and
`npm run dev` in `unknown/`, then open http://127.0.0.1:5174/unknown/. After changing it, run `npm run build` in
`unknown/` to update the copy the site serves.

`python -m twenty.play` plays a text-only game in the terminal, using the original rules without an account.

## Tests

| What | Windows (PowerShell) | Linux |
|---|---|---|
| Backend | `.\.venv\Scripts\python.exe -m pytest -q` | `.venv/bin/python -m pytest -q` |
| Site | `cd frontend; npm test; npx nuxt typecheck` | `cd frontend && npm test && npx nuxt typecheck` |
| 3D game | `cd unknown; npm test; npm run typecheck` | `cd unknown && npm test && npm run typecheck` |

The backend tests use the practice Warden and a stand-in model, so they cost nothing and make no OpenAI calls. They write
only to temporary folders. Every test must pass before you open a pull request.

## The cost and latency eval

`twenty/report.py` plays full games against the real model: 18 questions, 1 hint and 1 correct guess per game (19 paid
calls). It measures how long the model takes and what it costs. It is a developer tool, and it is left out of the
installer.

The game offers only the models listed in `twenty/catalog.py`, so the costs players see stay true. To add, remove or
re-price a model:
- run this eval for it;
- put its prices and measured cost per game and seconds per question in `catalog.py`;
- update `eval-report/` and the cost table in `README.md`.

1. In `.env`, set the key, the model and its prices in US dollars per **million** tokens, from OpenAI's pricing page:

   ```
   LLM_API_KEY=<your key>
   LLM_MODEL=gpt-6-luna
   OPENAI_PRICE_INPUT_PER_M=0.10
   OPENAI_PRICE_OUTPUT_PER_M=0.50
   ```

2. Run it (`--runs` is 1 to 100, default 20; `--yes` skips the confirmation question):

   | Windows (PowerShell) | Linux |
   |---|---|
   | `.\.venv\Scripts\python.exe -m twenty.report --runs 20` | `.venv/bin/python -m twenty.report --runs 20` |

3. It saves `reports/cost_report_<date>_<time>.md` and `.csv`. `reports/` is ignored by git, so copy the two files into
   `eval-report/` as `cost_report_<model>.md` and `.csv`. Then update the table in `eval-report/README.md`,
   `eval-report/estimate.md`, and the numbers in `twenty/catalog.py`.

## Building the installers

Players get **one file per operating system** that contains everything:
- the Python runtime and every library, bundled by PyInstaller;
- the site built to static files (`nuxt generate`), served by the backend itself;
- the 3D game, the fonts and the pictures;
- an embedded SQLite database, created in the player's data folder on first run.

It contains **no API key, no `.env`, no test accounts, no databases, no tests, and no `reports/`**. `installer/build.py`
refuses to finish if it finds a `.env` file or anything that looks like an OpenAI key in the output.

Each installer is built **on its own operating system**, because PyInstaller does not cross-compile.

| | Windows 10 or 11 | Ubuntu 22.04 or newer |
|---|---|---|
| Tools | Python 3.12, Node.js 22, [Inno Setup 6](https://jrsoftware.org/isinfo.php) | Python 3.12, Node.js 22, `sudo apt-get install -y libfuse2 tk8.6 libtk8.6` |
| Install build packages | `python -m pip install -r requirements.txt -r installer/requirements-build.txt` | the same |
| Build | `python installer/build.py --version 1.0.0` | the same |
| Result | `dist/TheUnknown-Setup-1.0.0.exe` | `dist/TheUnknown-1.0.0.AppImage` |

`build.py` runs `npm ci` and the builds in `unknown/` and `frontend/`, bundles the game with PyInstaller
(`installer/the-unknown.spec`) into `build/dist/TheUnknown/`, then makes the installer:
- **Windows:** Inno Setup (`installer/windows/the-unknown.iss`). It installs per user, with no administrator rights
  needed, and creates Start menu and desktop shortcuts. Its uninstaller asks "Also remove my data?" (default No).
- **Linux:** `appimagetool`, which it downloads on the first run (`installer/linux/`).

Add `--skip-page` to reuse a site you already built.

**Automatic releases.** `.github/workflows/release.yml` runs when you push a tag that starts with `v`. It builds on a
Windows runner and an Ubuntu 22.04 runner, runs the tests on both, and attaches both installers to a GitHub Release:

```powershell
git tag v1.0.0
git push origin v1.0.0
```

You can also start it by hand from the Actions tab (Run workflow) with a version number.

**Test on a clean machine** before you announce a release: a Windows 10 or 11 computer or VM and an Ubuntu 22.04 one, with
no Python, Node.js or Docker. Download the installer from the Release page and check:
- the first-run pop-up;
- a wrong key is refused;
- an account and a game, with both Game Over and a win;
- Skip email, and Forgot password with an email set up;
- closing and reopening keeps the account and settings;
- uninstalling asks about your data.

## Working rules

1. Never work on `main`. Run `git switch -c feature/<short-name>`, commit in small steps, push the branch and open a pull
   request.
2. Never commit `.env`, `reports/`, `node_modules/`, `build/`, `dist/`, installer files, databases or a key. Before you
   push, run both checks; each must print nothing:

   ```powershell
   git ls-files | Select-String -Pattern '(^|/)\.env$'
   ```

   ```powershell
   git grep -n -I -E "sk-[A-Za-z0-9_-]{20,}"
   ```

   On Linux: `git ls-files | grep -E '(^|/)\.env$'` and the same `git grep` line. If a key was ever committed, revoke it
   at OpenAI and make a new one; deleting the file does not remove it from the history.
3. A pull request says what changed and how you checked it. Another team member reviews it before it is merged.
4. New settings go in `.env.example` with an empty value. The real value stays in your own `.env` or, for the installed
   game, in the player's `settings.json`. Use the same name in both.
5. If you change an endpoint, a port or the allow-list, update `ARCHITECTURE.md` in the same pull request.

## Where things live

| To change | Edit |
|---|---|
| The secrets and their facts, the 20-question and hint rules | `twenty/rules.py` |
| The practice Warden's answers | `twenty/knowledge.py` |
| The host's prompts and the game flow (ask, guess, hint, out of questions) | `twenty/graph.py` |
| Which model is called, and how calls are timed and counted | `twenty/llm.py`, `twenty/meter.py` |
| The three models players can choose, with their prices and measured costs | `twenty/catalog.py` |
| A player's own choice (practice mode, or their key with one of the three models) | `twenty/warden.py`, `twenty/vault.py`, `unknown/src/ui/WardenPanel.tsx` |
| Case evidence, puzzle answers, deductions, rank | `twenty/cases.py`, `twenty/investigation.py` |
| Accounts, sessions, the leaderboard, the database | `twenty/accounts.py`, `twenty/leaderboard.py`, `twenty/db.py` |
| The first-run settings pop-up and the settings file | `twenty/settings.py`, `twenty/first_run.py`, the setup routes in `twenty/api.py`, `frontend/app/pages/setup.vue` |
| Password-reset email | `twenty/mailer.py` |
| A web endpoint | `twenty/api.py`, then allow it in `frontend/shared/allowed.ts` and add it to `ARCHITECTURE.md` |
| Serving the built page, security headers, local-only checks | `twenty/localweb.py` |
| The desktop launcher (port choice, small window) | `twenty/desktop.py` |
| Sign in, account, leaderboard pages | `frontend/app/pages/`, `frontend/app/components/` |
| The 3D room, the Warden, the evidence board, puzzles, menus | `unknown/src/game/`, `unknown/src/ui/` (see `unknown/README.md`) |
| Installer scripts and the release workflow | `installer/`, `.github/workflows/release.yml` |
| Site styles | `frontend/app/assets/css/` |
