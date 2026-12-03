# Twenty Questions: cost and speed report

Model: gpt-4.1-mini. Games played: 20 (20 won). Each game is a fixed script: 18 questions, 1 hint and a final correct guess (20 moves).

## Latency (seconds)

| What | Average | Median | 95th percentile | Slowest |
|---|---|---|---|---|
| Game (20 moves) | 17.02 | 16.47 | 20.77 | 22.35 |
| Model move | 0.90 | 0.79 | 1.46 | 4.15 |
| Model call | 0.89 | 0.77 | 1.46 | 4.13 |

## Tokens and calls (average per game)

- Model calls: 19.0
- Input tokens: 2636
- Output tokens: 115
- Retries after an unreadable reply (all games): 0

## Cost (USD)

Prices used: $0.4 per million input tokens, $1.6 per million output tokens.

| What | Average | Median | 95th percentile | Most expensive |
|---|---|---|---|---|
| One game | $0.00124 | $0.00124 | $0.00125 | $0.00126 |

Total for 20 games: $0.02477
