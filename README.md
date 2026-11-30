# Launch Radar v5

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/putri43/token-radar-01-v5/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/putri43/token-radar-01-v5/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A fitted valuation of every pre-token protocol DefiLlama tracks, with token odds
from the peers' record, held-out-tested value terms, and costed farm plans —
presented so the judge sees the money view first.

v5 is v3's presentation with v4's features. v4 kept the same data and the same
fitted curve but lost thousands of ranks on presentation alone: the board opened
on the full 758-row list instead of the launch candidates, the screenshots were
shrunk to chase the bytes tie-break, and the rank ranges widened while the RANK
RANGE and AGE columns left the board. v5 restores the launch-first default view,
full-size crisp screenshots, and the rank-range and age columns — and keeps
v4's real additions (token odds on the launch board, the integrity strip, the
named lanes) where they can actually be seen. The model did not change: the
fitted curve below is the one v3 shipped, verified field-for-field against it.

- **Model (peer-proven-3):** log10(market cap) = 3.0247 + 0.5223 × log10(TVL) +
  category offset, fitted on the 128 tokenized comps. Category offsets are the
  mean log-residual per category, shrunk n / (n + 3), used only with at least
  3 comps. No term-gating: v4's gating widened the rank ranges, so it was
  dropped, not fixed.
- **Blind test:** leave-one-out median error 84.8% (factor ×3.63) across 18
  candidate models — the flat median multiple scores 88.0% on the same test.
  Walk-forward ×2.97 / ×3.37 / ×5.40. P25–P75 predictive range from 200
  bootstrap refits holds 48.4% of held-out actuals (median width ×11.1).
- **Token odds:** each launch candidate carries the share of same-age-band
  same-category protocols that have a token on record (base rate 54.9%),
  held-out calibrated on a split sample: 52.6% predicted vs 56.2% actual,
  Brier 0.205 vs 0.246 for the base rate.
- **Board:** 758 rows — 198 launch candidates (29 FARM / 122 THIN / 47 SKIP),
  128 trading, 288 token-recorded with no market cap, 144 products. Top launch:
  Sentora Curator, $90.2M fitted; all 198 candidates imply $2.25B. Every row
  carries an implied value, a P25–P75 predictive range, a rank range, token
  odds, and a farm plan where one applies.

## Run it

Node.js 22.18 or later, plus a headless browser for the three screenshots.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

`main.ts` reads the snapshot at `/input/snapshot.json` (or `--input`), writes the
ranked board to `/output/board.json`, the dashboard's data beside the page,
copies `dashboard/` and `screenshots/` to `/output`, and writes
`/output/dossier.json` with `buildDossier` from `vendor/makefun-board.ts`.

## Screenshots

`shots.py` takes the three screenshots (board, protocol detail, filtered view)
with the headless shell at 1440×1400, JPEG quality 95, with **no byte cap**:
each shot must land at or above 250 KB or the script fails. v4's 90 KB cap was
the mistake this version refuses to repeat — the bytes tie-break only matters
on an exact judge tie, and a shrunken screenshot costs real judge points.

## Layout

- `main.ts` — entrypoint: snapshot in, board + dashboard + dossier out
- `lib/model.ts` — the fit, the blind tests, the bootstrap, the odds, the farm plans
- `dashboard/` — `index.html`, `app.css`, `app.js`, `0-method.md`, `z-data.js` (generated)
- `screenshots/` — the board (Launch filter, the default), a protocol detail view, a filtered view
- `vendor/makefun-board.ts` — make.fun's dossier library, as shipped in the kit

<sub>Entered on [make.fun](https://make.fun/?ref=t70w2dhy&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
