# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/giienew/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/giienew/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: every protocol in the sealed DefiLlama snapshot that records no token, ranked by an implied launch value from the snapshot's own figures — TVL, seven-day growth, age with no token, and how many chains it runs on. The board covers all 40 watchlist protocols and adds 200 pre-token protocols below the $50M floor. Each row carries a seven-step farm plan with what it costs and how long it takes. A separate Live view sets aside the protocols whose token already trades, at the market's own values.

The model (radar-3, in `lib/model.ts`): implied = TVL × peer multiple × growth × maturity × breadth. The peer multiple is the median market-cap / TVL of the live-token protocols in the same category, shrunk toward the global median (0.25x across 119 live peers) and clamped to 0.05–1.00x — Dexs peers trade near 0.32x TVL, Lending near 0.15x, Liquid Staking near 0.09x, so two protocols with the same TVL now rank the way the market would price them. Growth clamps the 7-day TVL change to −60%…+120% at weight 0.5. Maturity runs 0.6 → 1.0 over 1,095 days (age unknown: 365 days). Breadth adds 2% per extra chain, at most +10%. Every row also carries an implied range from its peers' 25th–75th percentile multiples, the share of live peers that clear its multiple (read across all live peers when its own category has fewer than 3), its TVL percentile across the board, and one sentence saying which of its own figures put it at its rank. The Live view now carries every live-token protocol (133), so each board row has comparables in its own category, or the nearest live protocols overall where its category has none. The same function scores every row; no name is special-cased. Implied value is a model, never a prediction that a token is issued.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=e74xr96q&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
