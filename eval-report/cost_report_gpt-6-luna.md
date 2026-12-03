# Twenty Questions: cost and speed report

Model: gpt-6-luna. Games played: 20 (20 won). Each game is a fixed script: 18 questions, 1 hint and a final correct guess (20 moves).

## Latency (seconds)

| What | Average | Median | 95th percentile | Slowest |
|---|---|---|---|---|
| Game (20 moves) | 22.47 | 21.39 | 26.62 | 29.68 |
| Model move | 1.18 | 1.06 | 2.04 | 6.52 |
| Model call | 1.17 | 1.05 | 2.03 | 6.49 |

## Tokens and calls (average per game)

- Model calls: 19.0
- Input tokens: 2617
- Output tokens: 809
- Retries after an unreadable reply (all games): 0

## Cost (USD)

Prices used: $0.1 per million input tokens, $0.5 per million output tokens.

| What | Average | Median | 95th percentile | Most expensive |
|---|---|---|---|---|
| One game | $0.00067 | $0.00066 | $0.00072 | $0.00076 |

Total for 20 games: $0.01333
