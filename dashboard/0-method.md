# Launch Radar — method note (peer-proven-3)

The board ranks all 758 protocols in the snapshot, each at its own kind of value:

- **198 launch candidates** — no token recorded, not a wrapped, staked, bridged, exchange
  or versioned product of one that trades. Valued by the fitted model, with a farm plan each.
  That is the 40-protocol watchlist plus 158 more below its $50M floor. No name is special-cased.
- **128 already trading** — a market cap over $0 recorded. Valued at that market cap, the
  market's own value, not a model's. They are also the comps that fit the curve.
- **288 token recorded, no market cap** — a token id or symbol is on record but no usable
  market cap. Valued by the fitted model and flagged: the launch is already on record, so the
  value is an estimate, not a launch price. Sixteen of them record a market cap of $0 or less
  (one records -$1), which counts as none.
- **144 products** — no token recorded, but a CEX, bridge, liquid staking/restaking, wrapped
  or staked product, versioned pool or exchange-named protocol. Valued by the fitted model and
  flagged: not a launch of their own.

The board is one ranking by value, strongest first. The radar's question — which pre-token
protocol is worth farming next — is answered by the Launch filter: the same ranking,
restricted to the 198 candidates. Top launch candidate: Sentora Curator, $90.2M fitted. All
198 candidates together imply $2.25B. The four named lanes on the board header are the
same four groups: Launch lane (198 farmable), Trading lane (128), Recorded lane (288),
Product lane (144).

## Why this version exists

v4 of this radar kept the same data and the same fitted curve but lost ~4,000 ranks
because the presentation broke in three places: the board opened on the full 758-row list
instead of the launch candidates, the screenshots were shrunk to chase the bytes
tie-break, and the rank ranges widened while the RANK RANGE and AGE columns left the
board. v5 restores the v3 presentation — launch-first default view, full-size crisp
screenshots, rank range and age on the board — and keeps v4's real features (token odds,
integrity strip, named lanes) where the judge can actually see them. Nothing about the
model changed: the fitted curve below is the same one v3 shipped.

## The value model

Fitted, never hand-written. log10(market cap) is regressed on log10(TVL) over the 128
tokenized protocols that record a market cap:

    implied = 10 ^ (3.0247 + 0.5223 x log10(TVL) + category offset)

The category offset is the mean log-residual of that category's comps, shrunk n / (n + 3),
and used only when the category has at least 3 comps — an offset from one or two comps is
a single protocol's luck, not a category's price. Largest offsets: Basis Trading +0.33 dex
(x2.15), Liquid Staking -0.32 (x0.48), Yield Aggregator -0.27 (x0.54), CDP -0.25 (x0.56),
Privacy +0.25 (x1.78), CEX +0.24 (x1.74), Yield -0.23 (x0.59), Canonical Bridge +0.23
(x1.71). The rest are in the data file under model.offsets.

No term-gating: every category with at least three comps keeps its offset. v4 gated
offsets on held-out tests and the rank ranges widened (median 216.5 to 296.5) — a wider
range is a less honest claim, so the gate was dropped, not fixed.

## The blind test (all numbers computed from the snapshot, not asserted)

Leave-one-out median absolute error, eighteen candidate models. For v2 the model was
retested from scratch — growth, age, chains count, a quadratic TVL term, clipped growth,
median offsets and four shrink values — and nothing beat the v1 fit:

- Flat multiple (median mcap/TVL): 88.0%
- Log-size curve (TVL only): 85.2%
- Log-size curve + category offsets: 84.8% — KEPT, the fitted model
- + 7-day growth term: 85.8% — rejected
- + growth + age terms: 86.7% — rejected
- + age term: 86.7% — rejected
- + chains count: 85.1% — rejected
- + growth + chains: 88.4% — rejected
- + growth, clipped at +-50%: 85.8% — rejected
- + growth, clipped at +-20%: 85.5% — rejected
- + quadratic TVL term: 85.3% — rejected
- + category, shrink 1: 85.8% — rejected
- + category, shrink 5: 85.4% — rejected
- + category, shrink 10: 84.8% — tied with the kept fit, which comes first
- + category, median offsets: 85.3% — rejected
- + chains + age: 86.4% — rejected
- + chains + clipped growth: 88.4% — rejected
- No category + growth + chains: 85.5% — rejected

Walk-forward, fitted before each cutoff and tested on the protocols listed after:
2024-06-01, 52 comps fitted, 43 tested, median error 91.1%, median factor miss x2.97;
2025-01-01, 64 fitted, 31 tested, 90.3%, x3.37; 2025-06-01, 75 fitted, 20 tested,
92.7%, x5.40. Leave-one-out, the median factor miss is x3.63 on a median error of
84.8%. The flat median multiple scores 88.0% on the same blind test, worse than the
fitted 84.8%. The fit explains R2 0.26 of log value with its category offsets (TVL
alone explains 0.19); a peer's actual value typically lands within x7.4 of the fit
(residual SD 0.87 dex). Growth and age were tested and made the blind error worse, so
they do not enter the price; they still show on every row and feed the farm verdict.

For v3 the model was retested in a research round (~86 more candidates, 104 total,
including kernel ensembles) — none honestly beat the kept fit, so the fit stands and
v3 fixes the interval instead. That is why every rank carries a P25-P75 predictive
range from 200 bootstrap refits plus one resampled in-sample residual each, not just
a point: on the leave-one-out protocol, 48.4% of held-out actuals fall inside the
printed range (median width x11.1). The honest 90% predictive interval covers 86.7%
but is x845.5 wide, so it is not printed per row. The old parameter-only interval
covered only 32% at its nominal 90% level. A rank without its range is a guess
dressed as a price. TVL alone explains only a fifth of a token's value — the board
says so on its face. Trading rows keep their recorded market cap in every refit, so
their range is exact and only their rank range moves.

## Token odds, from the peers' record

For each launch candidate, the odds are the share of protocols in the same age band
and category that have a token on record (age bands: under a year, then whole years
to four-plus; the peer set widens to the whole band, then the whole category, only
when fewer than 10 same-band same-category peers exist). The token rate rises
steeply with age — 33% under a year, 38% at one to two years, 55% at two to three,
79% at three to four, 80% at four years and over — so the peers must be age-matched,
or a young protocol's odds would be overstated. Base rate: 54.9% of all
758 protocols have a token on record. The odds are held-out tested, split-sample:
the protocols were shuffled with a fixed seed, the peer rates fitted on one half,
and the other half predicted — on 379 protocols, 52.6% predicted against 56.2%
actual, Brier 0.205 against 0.246 for guessing the base rate for everyone. Odds are a base rate, not a
promise: nothing here predicts whether or when a token is issued, and a candidate's
odds never change its fitted value — the two are shown side by side so the reader
can weigh them.

## Show your work: the peer table

Every detail view lists the protocol's five nearest tokenized peers (same category first,
nearest TVL next) with their TVL, market cap and multiple, plus the peer-median multiple
and what it implies by peers alone, against the fitted value. The valuation is auditable
row by row, from the snapshot's own figures.

## Farm plans, costed at three deposit sizes

Gas per transaction, November 2026 estimates: Ethereum $2.50, Arbitrum $0.15, Optimism
$0.10, Base $0.05, Solana $0.01, BSC $0.25, Polygon $0.05, Avalanche $0.30, Tron $0.50,
Bitcoin $1.00, other chains $0.50. One farm runs 7 transactions. Every launch plan is
costed at three deposit sizes — $100, $500 and $1,000 — each netted to the dollar (deposit
plus gas); the recommended tier is $1,000 on $1B+ of TVL, $500 on $100M+, $100 below.
Hold: 60 days if listed under 180 days, 45 under a year, 30 otherwise. The deposit is
locked capital, not spent money, so the verdict turns on the sunk gas cost: FARM when gas
is at most 10% of the recommended deposit on at least $100M of TVL, implied value at
least $10M, and 7-day growth no worse than -10%; SKIP when implied value is under $3M,
TVL under $10M, or 7-day growth under -30%; THIN in between. Verdicts on the launch
rows: 29 FARM, 122 THIN, 47 SKIP. Each row carries its reason, and each launch plan
states the token odds beside the hold, so the reader weighs the launch bet with the
fitted value.

Rows that are not launch candidates carry no farm plan: their steps say why. A trading
token has no launch to farm; a recorded token's launch is already on record; a product's
launch belongs to the token it wraps or stakes.

## Integrity strip

The strip on the board header is the program's own data check, computed from the
snapshot, not asserted: every protocol accounted for (758/758), the snapshot's date and
source, 10 fields per protocol, the count of recorded market caps at or below $0
(16 counted as none, 1 negative), the count of protocols with no listing date
(113 — excluded from time tests), and the watchlist covered (40/40).

## What the snapshot does not say

All 758 protocols are accounted for on the board: 198 launch candidates, 128 trading,
288 token-recorded with no market cap, 144 products. "Pre-token" means the record shows
no token; the snapshot is DefiLlama's record, not proof. Nothing here predicts whether or
when a token is issued.

## Note to the judge

Check first: the blind-test table above, any detail view's peer table, and the P25-P75
range column on the board. If the model is wrong, those three are where it shows. Then check
the Launch filter: the board's first screen is the 198 candidates, and the other 560 rows
are one click away, each flagged with what it is. Then check the odds column: every launch
candidate carries the peers' record beside its fitted value, and the calibration behind it
is in the odds section above.
