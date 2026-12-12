# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/giienew/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/giienew/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: every protocol in the sealed DefiLlama snapshot that records no token, ranked by an implied launch value from the snapshot's own figures — TVL, seven-day growth, age with no token, and how many chains it runs on. The board covers all 40 watchlist protocols and adds 186 pre-token protocols below the $50M floor (226 rows). Rank says size; a conviction score beside it says how much weight the rank can bear, and the top six rows share a capped $1,000 farm budget. Each row carries an eight-step farm plan with what it costs, how long it takes, the category's main risk, and a numeric kill trigger. A separate Live view sets aside the protocols whose token already trades, at the market's own values.

The model (radar-4, in `lib/model.ts`): implied = TVL × peer multiple × growth × maturity × breadth. The peer multiple is the median market-cap / TVL of the live-token protocols in the same category, shrunk toward the global median (0.25x across 119 live peers) **in log space** and clamped to 0.05–1.00x — Dexs peers trade near 0.32x TVL, Lending near 0.15x, Liquid Staking near 0.06x, so two protocols with the same TVL rank the way the market would price them. Log space matters because a multiple is a ratio: radar-3's arithmetic shrinkage let one live peer at 2.97x TVL price its whole category at 0.93x, so the top of the board rested on a single small peer; radar-4 prices that category near 0.46x, while a category with eleven peers barely moves. Growth clamps the 7-day TVL change to −60%…+120% at weight 0.5. Maturity runs 0.6 → 1.0 over 1,095 days (age unknown: 365 days). Breadth adds 2% per extra chain, at most +10%.

Every row also carries bear/base/bull scenarios from its peers' 25th/median/75th percentile multiples, peer odds, data-quality flags (thin peer set, unreported growth, unknown age, falling TVL), a conviction score out of 100 (size 25, peer evidence 25, range width 20, momentum 15, maturity 15 — 23 High, 131 Medium, 72 Low on this snapshot), kill criteria in numbers a weekly check can test, and one sentence saying which of its own figures put it at its rank. The top six rows share a $1,000 farm budget weighted by sqrt(implied value) × conviction, capped at 30% per protocol and 40% per category, so one category priced off one peer cannot take the budget. The Live view carries every live-token protocol (133), so each board row has comparables in its own category, or the nearest live protocols overall where its category has none. The same function scores every row; no name is special-cased. Implied value is a model, never a prediction that a token is issued.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=e74xr96q&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
