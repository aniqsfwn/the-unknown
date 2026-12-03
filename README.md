# The Unknown

A first-person mystery game. At 04:17 the Hollow Street laboratory lost power for ninety seconds, and when the lights came
back something was sealed inside the containment chamber. You walk through the lab, open drawers, read the evidence,
solve the locks that guard the rest, and question the Warden, a hologram that knows what the thing is but only answers yes
or no. You have twenty questions. Pin the clues to the evidence board, write down your theories, and name the subject
before your questions run out.

## Download and play

1. **Download** the installer for your computer from the
   [Releases page](../../releases/latest):

   | Your computer | Download |
   |---|---|
   | Windows 10 or 11 (64-bit) | `TheUnknown-Setup-<version>.exe` |
   | Linux (64-bit, Ubuntu 22.04 or newer, Debian 12 or newer) | `TheUnknown-<version>.AppImage` |

2. **Run it.**
   - **Windows:** double-click the file, then press Next and Finish. The installer is not code-signed, so Windows may show
     "Windows protected your PC". Click **More info**, then **Run anyway**.
   - **Linux:** right-click the file, open Properties, Permissions, tick **Allow executing file as program**, then
     double-click it. In a terminal, `chmod +x TheUnknown-*.AppImage` does the same.

3. **Open the game** from the Start menu or the desktop icon **The Unknown**. On Linux, double-click the AppImage. A small
   window opens and your browser opens the game. Keep the small window open while you play; closing it stops the game.

4. **First time only:** paste your OpenAI API key, press **Test key**, then **Save and play**. Add an email address and an
   email app password only if you want **Forgot password** to work; otherwise press **Skip email**.

   ![The first-run settings pop-up](docs/first-run.jpg)

5. **Create an account and play.** Your first case starts with a short guided tour.

You need nothing else: no Python, Node.js, Docker, terminal, settings file or database. Everything is inside the
installer.

## How to play

- **Your goal:** work out what is in the chamber, then name it at the console beside the chamber.
- **Searching is free.** Walk around and examine anything that lights up when you look at it. Five pieces of evidence are
  hidden in the room. Three of them are locked away: a desk drawer, the lab terminal and the security stills. Something
  else in the room tells you how to open each one.
- **Twenty questions.** Walk up to the Warden and ask yes-or-no questions. It answers yes, no, sometimes or unclear, and
  every question costs one of your twenty.
- **One clue.** After ten questions the Warden offers one clue. It costs a question too.
- **Wrong answers cost a question.** A wrong final answer costs one question, and the case goes on.
- **Board and notebook.** Everything you find is pinned to the evidence board and written into your notebook. Connect two
  clues on the board to make a deduction, and write your theories in the notebook.
- **Winning:** name the subject before your questions run out. Your rank rewards questions saved, evidence found, puzzles
  solved and deductions made. Leaderboard points are 10 for every question you had left, plus 10. Running out of
  questions closes the case unsolved.

### Controls

| Key | Action |
|---|---|
| W A S D | Walk |
| Mouse | Look around (click the game first) |
| Shift | Run |
| Ctrl or C | Crouch |
| E | Examine, open, talk to the Warden; press again to put things back |
| Tab or N | Open or close your notebook |
| F | Flashlight on or off |
| Esc | Pause, or step back from a panel |
| F11 | Full screen (in your browser) |

## Your OpenAI key and what it costs

The Warden uses **your own** OpenAI key, and OpenAI charges your account for each question. You choose one of three
models; the game offers no others, so these costs are what you pay. They were measured over 20 full games per model (see
the [cost & latency eval report](eval-report/)):

| Model | Cost per game | 1,000 games | Wait per question |
|---|---|---|---|
| **gpt-6-luna** (default, cheapest) | about US$0.0007 | about US$0.67 | about 1.2 s |
| gpt-5.6-luna (balanced) | about US$0.0008 | about US$0.75 | about 1.0 s |
| gpt-4.1-mini (fastest) | about US$0.0012 | about US$1.24 | about 0.9 s |

A game costs less than a fifth of a US cent on any of them. **Practice mode** (in the game's Warden menu) is free and
needs no key, but its answers are built in rather than from an AI.

- Get a key at [platform.openai.com/api-keys](https://platform.openai.com/api-keys).
- The key is saved only on your computer and is never shown again; the game shows only its last four characters.
- To change the key or the model, open **Settings** in the game's menu (or **Game settings** on your account page).

## Where your data lives

| | Windows | Linux |
|---|---|---|
| Accounts, cases, leaderboard | `%APPDATA%\TheUnknown\data\` | `~/.config/the-unknown/data/` |
| Settings (key and email) | `%APPDATA%\TheUnknown\settings.json` | `~/.config/the-unknown/settings.json` |
| Game log | `%APPDATA%\TheUnknown\data\logs\game.log` | `~/.config/the-unknown/data/logs/game.log` |

Updating the game keeps your data and settings. The key and the email app password are stored encrypted with Windows'
own protection on Windows. On Linux the settings file can be read only by you.

## Uninstall

- **Windows:** Settings, Apps, **The Unknown**, Uninstall. You are asked "Also remove my data?"; the default is No, which
  keeps your accounts and settings for a future install.
- **Linux:** delete the AppImage. To remove your data too, delete `~/.config/the-unknown`.

## Troubleshooting

| Problem | What to do |
|---|---|
| The page does not open | Make sure the small **The Unknown** window is open, then press **Open the game** in it. Or type the address it shows (for example http://127.0.0.1:8401) into your browser |
| Key rejected | The key may be mistyped, revoked or out of credit. Check your key and billing at platform.openai.com, then paste the key again. The game reopens Settings by itself when OpenAI refuses the key |
| Port in use | Nothing to do. If port 8401 is busy the game picks another free port and opens the right address itself |
| I want to change my key | Open **Settings** in the game's menu, paste the new key, press **Test key**, then **Save and play** |
| Forgot password does not work | Password reset needs an email. Add your email address and an app password in **Settings** |
| The game is slow | Open Settings in the game (Esc, Settings) and set Graphics quality to Medium or Low. On slow computers the game lowers it by itself |

## For developers

- [DEVELOPING.md](DEVELOPING.md): run from source, tests, building the installers, branches and pull requests.
- [ARCHITECTURE.md](ARCHITECTURE.md): how the page, the web server and the game logic connect.
- [eval-report/](eval-report/): cost & latency eval report for the three models the game offers.
