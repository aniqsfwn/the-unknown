# Cost and latency estimate

## The run

| | |
|---|---|
| Model | OpenAI `gpt-6-luna`, the game's default model |
| Date of the run | 3 December 2026 |
| Games | 20 (each subject twice), all won. Each game follows the fixed script: 18 questions, 1 hint, 1 correct guess, so 19 paid model calls per game and 380 in total |
| Prices used | US$0.10 per million input tokens, US$0.50 per million output tokens: OpenAI's standard rates for `gpt-6-luna` (short context) on its pricing page on the day of the run |
| Files | `cost_report.md` and `cost_report.csv` in this folder, copied from `reports/cost_report_20261203_215340.*` |

We first tried `gpt-4o-mini`, but our OpenAI project has no access to it. The first call was refused (403), nothing was
charged, and we switched to `gpt-6-luna`.

## Latency: how long the player waits for the Warden

| Per question | Average | Median | 95th percentile | Slowest |
|---|---|---|---|---|
| Model move (what the player waits for) | 1.18 s | 1.06 s | 2.04 s | 6.52 s |
| Whole game, 20 moves | 22.5 s | 21.4 s | 26.6 s | 29.7 s |

To the player this feels like a short pause. The Warden's "thinking" animation already runs for about 0.9 s per question,
so most answers arrive while it is still thinking. One question in twenty takes about 2 s, which still reads as the Warden
pausing for effect. The slowest call in 380 took 6.5 s: noticeable, but the panel keeps showing "thinking" and the question
cannot be sent twice. There were no unreadable replies, so no retries.

## Cost

| | US dollars |
|---|---|
| Average game | $0.00067 (median $0.00066, 95th percentile $0.00072, most expensive $0.00076) |
| 100 games (average x 100) | about $0.067 |
| 1,000 games (average x 1000) | about $0.67 |
| The whole 20-game run | $0.0133 |

A game uses about 2,617 input tokens and 809 output tokens. Output is 60% of the cost ($0.00040 of $0.00067), even
though the visible answer is a tiny JSON object of about 7 tokens. That leaves roughly 35 more output tokens per call,
which are most likely the model's internal reasoning.

A real player's game costs about the same or less:
- Searching the room, the puzzles and the deductions cost nothing.
- A case ends as soon as the player names the subject; this script always spends all 20 moves.
- Leaving the hint unused saves one call.

## One idea to lower cost and latency

**Turn the model's reasoning down for yes/no answers.** The Warden's job is a one-word answer from a short list of facts,
which needs little reasoning. Setting the lowest reasoning effort (or a small output-token cap) in `twenty/llm.py` should
cut output tokens from about 42 to about 10 per call. We expect:
- cost per game to drop by about half, to roughly $0.0003, so $0.30 per 1,000 games;
- each answer to arrive a few hundred milliseconds sooner, mostly in the slow tail.

We would rerun this report to confirm, and check that answer quality does not drop.

Prompt caching would not help here. Each call's prompt is only about 140 tokens, which is below the size OpenAI caches,
so the cached-input price never applies.
