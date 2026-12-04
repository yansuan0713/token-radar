# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/yansuan0713/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/yansuan0713/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)


Launch Radar: a token launch radar for make.fun's token-radar-01 bounty. The program reads the
sealed DefiLlama snapshot, finds every protocol that records no token and is not a wrapped, staked
or bridged product of one that trades — the watchlist's own test, applied at every size, so all 40
watchlist protocols and every early candidate below the $50M floor are ranked — and prices each
launch from the market itself: every category is valued at the median market-cap-per-TVL its
trading peers already carry, winsorised and shrunk toward the snapshot-wide median in log space,
then adjusted for seven-day TVL momentum, for how long the protocol has run with no token, and for
the chains its TVL already spans. The dashboard ranks the board by that implied value, shows the
full worked equation for every protocol, sets the live-token protocols aside at their real market
caps, and gives each row a seven-step farm plan with what it costs and how long it takes.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit input directory>
```

Node.js 22.18 or later, standard library only; the program runs offline on the sealed snapshot and
writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` into the output
directory. Open `dashboard/index.html` from the output directory to read the board.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
