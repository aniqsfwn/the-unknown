# Cost & latency eval report

How much a game of The Unknown costs in OpenAI fees, and how long the player waits for the Warden. The game offers
exactly these three models, so these figures are what players pay. The list is fixed in `twenty/catalog.py`.

| Model | Cost per game (average) | 100 games | 1,000 games | Wait per question (average / 95th percentile) | Note |
|---|---|---|---|---|---|
| **gpt-6-luna** (default) | $0.00067 | $0.067 | $0.67 | 1.18 s / 2.04 s | Cheapest |
| gpt-5.6-luna | $0.00075 | $0.075 | $0.75 | 1.03 s / 1.55 s | Balanced |
| gpt-4.1-mini | $0.00124 | $0.124 | $1.24 | 0.90 s / 1.46 s | Fastest |
| Practice mode | $0 | $0 | $0 | instant | No AI, built-in answers |

Each figure comes from **20 full games per model**, run on 3 December 2026 with `python -m twenty.report --runs 20`. Every
game follows the same script: 18 questions, 1 hint, then the correct answer, so 20 moves and 19 paid model calls. All 60
games were won, and no reply had to be retried.

## Files

| File | What it is |
|---|---|
| [estimate.md](estimate.md) | Our reading of the numbers: what the waits feel like, the cost at scale, and one idea to make it cheaper and faster |
| [cost_report_gpt-6-luna.md](cost_report_gpt-6-luna.md) / [.csv](cost_report_gpt-6-luna.csv) | Raw report for the default model, one CSV row per game |
| [cost_report_gpt-5.6-luna.md](cost_report_gpt-5.6-luna.md) / [.csv](cost_report_gpt-5.6-luna.csv) | Raw report for gpt-5.6-luna |
| [cost_report_gpt-4.1-mini.md](cost_report_gpt-4.1-mini.md) / [.csv](cost_report_gpt-4.1-mini.csv) | Raw report for gpt-4.1-mini |

Prices are OpenAI's standard rates per million tokens on the day of the run:

| Model | Input | Output |
|---|---|---|
| gpt-6-luna | $0.10 | $0.50 |
| gpt-5.6-luna | $0.20 | $1.20 |
| gpt-4.1-mini | $0.40 | $1.60 |

To repeat the eval, see "The cost and latency eval" in [DEVELOPING.md](../DEVELOPING.md).
