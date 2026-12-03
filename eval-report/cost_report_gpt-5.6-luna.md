# Twenty Questions: cost and speed report

Model: gpt-5.6-luna. Games played: 20 (20 won). Each game is a fixed script: 18 questions, 1 hint and a final correct guess (20 moves).

## Latency (seconds)

| What | Average | Median | 95th percentile | Slowest |
|---|---|---|---|---|
| Game (20 moves) | 19.52 | 18.95 | 21.56 | 24.16 |
| Model move | 1.03 | 0.93 | 1.55 | 6.37 |
| Model call | 1.02 | 0.92 | 1.55 | 6.34 |

## Tokens and calls (average per game)

- Model calls: 19.0
- Input tokens: 2617
- Output tokens: 187
- Retries after an unreadable reply (all games): 0

## Cost (USD)

Prices used: $0.2 per million input tokens, $1.2 per million output tokens.

| What | Average | Median | 95th percentile | Most expensive |
|---|---|---|---|---|
| One game | $0.00075 | $0.00073 | $0.00081 | $0.00081 |

Total for 20 games: $0.01496
