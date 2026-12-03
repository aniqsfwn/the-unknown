# Cost and latency estimate

## The runs

| | |
|---|---|
| Models | The three the game offers: `gpt-6-luna` (default), `gpt-5.6-luna`, `gpt-4.1-mini` |
| Date | 3 December 2026 |
| Games | 20 per model, 60 in all, every one won. Each game follows the fixed script: 18 questions, 1 hint, 1 correct guess, so 19 paid model calls per game |
| Prices used | OpenAI's standard rates (short context) on its pricing page that day, in US dollars per million tokens: gpt-6-luna $0.10 in / $0.50 out, gpt-5.6-luna $0.20 / $1.20, gpt-4.1-mini $0.40 / $1.60 |
| Files | `cost_report_<model>.md` and `.csv` in this folder, copied from `reports/` |

We first tried `gpt-4o-mini`, but our OpenAI project has no access to it. That call was refused (403) and nothing was
charged. We then limited the game to the three models above, so the figures here match what a player pays: the
setup pop-up and the Warden panel offer only these three, and show each one's cost.

## Latency: how long the player waits for the Warden

| Per question | gpt-6-luna | gpt-5.6-luna | gpt-4.1-mini |
|---|---|---|---|
| Average | 1.18 s | 1.03 s | 0.90 s |
| Median | 1.06 s | 0.93 s | 0.79 s |
| 95th percentile | 2.04 s | 1.55 s | 1.46 s |
| Slowest of 380 | 6.52 s | 6.37 s | 4.15 s |
| Whole game, 20 moves (average) | 22.5 s | 19.5 s | 17.0 s |

To the player, all three feel like a short pause:
- The Warden's "thinking" animation runs for about 0.9 s per question, so on gpt-4.1-mini most answers arrive before it
  ends.
- On gpt-6-luna, one question in twenty takes about 2 s, which still reads as the Warden pausing for effect.
- The rare slow call (4 to 6.5 s) is noticeable. But the panel keeps showing "thinking", and the question cannot be sent
  twice.

## Cost

| | gpt-6-luna | gpt-5.6-luna | gpt-4.1-mini |
|---|---|---|---|
| Average game | **$0.00067** | **$0.00075** | **$0.00124** |
| Median / 95th percentile / most expensive | $0.00066 / $0.00072 / $0.00076 | $0.00073 / $0.00081 / $0.00081 | $0.00124 / $0.00125 / $0.00126 |
| 100 games (average x 100) | $0.067 | $0.075 | $0.124 |
| 1,000 games (average x 1000) | $0.67 | $0.75 | $1.24 |
| Tokens per game, input / output | 2,617 / 809 | 2,617 / 187 | 2,636 / 115 |
| The whole 20-game run | $0.0133 | $0.0150 | $0.0248 |

**gpt-6-luna is the cheapest but the slowest, and gpt-4.1-mini is the fastest but costs nearly twice as much.**
- The visible answer is a tiny JSON object of about 6 tokens per call.
- gpt-4.1-mini writes about that (115 output tokens per game).
- gpt-6-luna writes about 42 per call (809 per game), so most of its output is internal reasoning. That reasoning makes it
  the slowest, and it still costs least because its prices are three to four times lower.

A real player's game costs about the same or less:
- Searching the room, the puzzles and the deductions cost nothing.
- A case ends as soon as the player names the subject, while the script always spends all 20 moves.
- Leaving the hint unused saves one call.

## One idea to lower cost and latency

**Turn gpt-6-luna's reasoning down for yes/no answers.** The Warden only picks one word from a short list of facts, which
needs little reasoning. Setting the lowest reasoning effort (or a small output-token cap) in `twenty/llm.py` should bring
its output from about 42 tokens per call close to gpt-4.1-mini's 6. We expect:
- the cost of a game to fall from $0.00067 to about $0.0003, so roughly $0.30 per 1,000 games;
- each answer to arrive a few hundred milliseconds sooner, mostly in the slow tail.

That would make the default model both the cheapest and about as fast as gpt-4.1-mini. We would rerun this eval to
confirm, and check that answer quality does not drop.

Prompt caching would not help. Each call's prompt is only about 140 tokens, which is below the size OpenAI caches, so the
cached-input price never applies.
