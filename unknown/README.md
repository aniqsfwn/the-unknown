# The Unknown: Case File 001

A first-person 3D mystery game built on the Twenty Questions backend. You are an investigator in the Hollow Street laboratory. At 04:17 the power failed, and when it came back something was in the containment chamber. Search the room, solve what was sealed away, question the Warden, connect the evidence and name the subject before your twenty questions run out.

The FastAPI + LangGraph backend still owns every rule: the secret, every answer, the question count, the hint, guess checking, winning and losing. It also owns the new investigation layer: clue text, puzzle answers, deductions and the end-of-case report. The browser never sees the subject's name until the backend has closed the case.

## Play it

Players install the game from the Releases page (see `../README.md`). Developers run it from source as `../DEVELOPING.md`
describes: the backend (`python -m twenty.api`) and the Nuxt site (`npm run dev` in `frontend/`), then open
http://localhost:3000/unknown/.

The built game lives in `frontend/public/unknown`, so the site serves it as static files. After changing the game's
source, rebuild it:

```powershell
cd unknown
npm install
npm run build
```

`npm run dev` in `unknown/` serves the game on http://127.0.0.1:5174/unknown/ with hot reload. It forwards `/api` to
`TQ_API` (default `http://127.0.0.1:8401`). Sign in through the site on the same host name, or register through the API,
because the sign-in cookie belongs to the host name.

## The Warden's AI

**The Warden** in the main menu and the pause menu picks what answers the player's questions:
- free practice mode;
- the player's own OpenAI key with one of three fixed models (gpt-6-luna, gpt-5.6-luna, gpt-4.1-mini), each showing its measured cost per game from `../eval-report/`;
- this computer's setting (the key from the first-run pop-up, or `.env` for developers).

The model list is fixed on purpose, so the cost figures stay true. It lives in `twenty/catalog.py`. The backend sends one short test message and saves only if the service answers. While the Warden is in practice mode the main menu shows a note with a **Set up the Warden** button, and the briefing mentions it.

If the service fails during a case, the backend answers 424, the Warden says the question was not counted, and a notice says why and where to change the setting. If it was this computer's key that OpenAI refused, the game reopens the first-run settings pop-up.

The panel is `src/ui/WardenPanel.tsx`. The backend side is `twenty/warden.py` (services, checks, model lists), `twenty/vault.py` (key encryption) and `twenty/llm.py` (each player's setting is applied per request).

## First-time players

- **The guided tour.** The first time someone begins a case, the briefing offers **Begin with a guided tour** (or **Skip the tour**). The tour has 11 steps and each one finishes when the player actually does it: look around, walk, read the case file, examine the intake photograph, open and close the notebook, question the Warden, ask a question, step away, open the evidence board. Two closing steps explain the locked evidence and the final conclusion.
- **Waypoints.** A glowing marker floats over the object each step is about, visible through walls.
- **Any order.** Steps the player already did tick off at once.
- **Skipping.** Skip any time with **Skip guided tour** in the pause menu (Esc).
- **Afterwards.** The browser remembers the tour is done. Returning players see **Take the guided tour** on the briefing instead.
- **How to play.** The main menu and the pause menu both have **How to play**: the goal, the rules, the controls and tips. Its **Show the guided tour on my next case** button resets the tour.

Tour steps are in `src/game/tutorial/steps.ts`, the driver in `src/game/tutorial/tour.ts`, the marker in `src/game/tutorial/Beacon.tsx`, and the card in `src/ui/Tour.tsx`.

## Controls

| Key | Action |
|---|---|
| W A S D | Move |
| Mouse | Look (click the view to capture the mouse) |
| Shift | Run |
| Ctrl or C | Crouch |
| E | Interact, and put an inspected item back |
| Tab or N | Open or close the notebook |
| F | Flashlight on or off |
| Esc | Pause, or step back from a panel |

Settings (pause menu or main menu): master, music and effects volume; the Warden's voice; subtitles; mouse sensitivity; invert look; graphics quality (low, medium, high); reduce motion.

Graphics quality starts at Medium on integrated graphics (Intel, most laptop chips) and at High otherwise. While playing, the render resolution adjusts itself to keep the frame rate up, and if the game still runs slowly at the lowest resolution it steps the quality down one level and says so. Shadows from lights that never move refresh four times a second instead of every frame.

## How a case plays

1. **Briefing.** The case file gives the incident, the reference K-47 and the subject's classification (animal, food, object or place).
2. **Explore for free.** Walking and examining things never costs a question.
3. **Evidence.** Five pieces, each served by the backend for this subject only:
   | Evidence | Where | How |
   |---|---|---|
   | Intake photograph | On the desk | Examine it |
   | Field report | Filing cabinet, top drawer | Open the cabinet |
   | Witness statement | Locked desk drawer | Puzzle: a 4-digit lock "set to the minute it happened". The wall clock stopped at 4:17 |
   | Lab analysis | Lab terminal | Puzzle: the analysis is sealed; retrieve it by the case reference on the case file, the photo caption and the door plate |
   | Movement log | Security stills on the side table | Puzzle: put four camera stills in time order |
   The backend checks every puzzle answer, so the clue cannot be taken without solving it.
4. **The Warden.** Walk up to the hologram and press E. It wakes, turns to face you and answers one word: yes, no, sometimes or unclear. Each question costs one of twenty. The Warden also says when a question was sharp, broad, two questions in one, or a repeat. After ten questions it offers one clue, which costs a question.
5. **Evidence board.** Every clue, the intake photo and the Warden's answers are pinned to the cork board on the left wall. Pick two pieces of evidence that explain each other; if the backend agrees they connect, a deduction card is pinned between them with red string. There are three to find.
6. **Notebook.** Case summary and objectives, all evidence, every question and answer, deductions, and hypotheses: write a candidate, mark each clue as supporting or contradicting, set your confidence, discard and restore. Hypotheses are your own notes, stored in your browser.
7. **Final conclusion.** At the console beside the chamber the room darkens, you name the subject, and the Warden asks "Are you certain?". A wrong conclusion costs a question and play continues. A right one lowers the chamber glass and the subject materialises as a hologram.
8. **Debrief.** Case solved or unsolved, the subject, questions used, evidence found, puzzles solved, deductions, wrong conclusions, clue used, an investigator rank (S, A, B, C) and the leaderboard points.

Running out of questions closes the case: the lights fail, the Warden goes dark and the chamber stays sealed.

### Rank

Investigation score = questions left × 5 + evidence × 8 + puzzles × 10 + deductions × 5 − wrong conclusions × 10 − clue used × 10. S from 150, A from 115, B from 80, otherwise C. Leaderboard points are unchanged (10 per question left, plus 10).

## Backend additions

All under `/api`, signed-in, and only for the case's owner.

| Route | Does |
|---|---|
| `GET /api/games/{id}/investigation` | Evidence sources (found or not), clues found, deductions |
| `POST /api/games/{id}/inspect` | `{source, answer?}` Reveal a clue; puzzle sources need the right answer |
| `POST /api/games/{id}/deduce` | `{first, second}` Connect two found clues |
| `GET /api/games/{id}/report` | After the case closes: stats, rank, the subject |
| `POST /api/games/{id}/ask` | Unchanged, plus an `insight` on the question's quality |

Case content is in `twenty/cases.py`; logic in `twenty/investigation.py`; progress is stored per game in the `investigations` table. A test checks that no clue or deduction names its subject.

## How the code is laid out

```
src/
  api/client.ts            fetch calls and error handling
  game/
    case/case001.ts        room layout, documents, objectives, puzzle props for this case
    state/store.ts         one Zustand store: phases, case, investigation, hypotheses, settings
    state/actions.ts       every game flow: interact, puzzles, questions, hint, conclusion, endings
    state/events.ts        event bus (CLUE_DISCOVERED, HOST_ANSWERED, WRONG_GUESS, CASE_SOLVED…)
    state/controls.ts      pointer lock and keys
    player/                Rapier capsule controller, head bob, footsteps, hands and flashlight
    interaction/           Interactable wrapper: focus raycast, highlight, prompt
    environment/           room, furniture and props, lighting and lightning
    host/                  the Warden: model, moods, voice, lines
    evidence/              the 3D evidence board
    chamber/               containment chamber, wall counter, final console, subject holograms
    cinematics/CameraRig   first person, focus shots, reveal dolly
    audio/audio.ts         procedural sound: ambience, footsteps, music, effects, voice
    textures/canvas.ts     procedural textures: wood, wallpaper, cork, paper, photographs
    effects/               post-processing and the hologram shader
  ui/                      menus, HUD, panels, notebook, puzzles, debrief
```

Game phases: boot, menu, loading, briefing, explore, inspect, host, puzzle, notebook, board, final, reveal, report, paused.

A new case means a new `caseNNN.ts` for the room and a matching entry in `twenty/cases.py` for its evidence, puzzles and deductions.

## Assets and licences

- **3D models, textures, sound and music:** made in code for this project. Furniture and props are built from bevelled geometry; wood, wallpaper, cork, paper, photographs and the clock face are drawn on canvases; every sound is synthesised with the Web Audio API. No external models, images or audio files are used.
- **The Warden's voice:** the browser's built-in speech synthesis, so it sounds different on each computer. Turn it off in settings.
- **Fonts:** Bodoni Moda, Archivo and Caveat, from Fontsource, under the SIL Open Font License 1.1.
- **Libraries:** three.js, React Three Fiber, Drei, Rapier (via @react-three/rapier), postprocessing, Zustand, React, Vite, Tailwind CSS. All MIT or Apache 2.0.

## Checks

```powershell
npm test
npm run typecheck
```
