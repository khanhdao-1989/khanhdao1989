# RESULTS — khanhdao1989

Date: 2027-01-01 (UTC). Revision: 4h closed-bar execution and risk sizing update.

## Scope
The original EMA8/EMA21, RSI14, 3-bar momentum and ATR20 regime logic are retained. Live snapshot now uses closed 4h candles, matching replay. Base sizing is 0.20x at strength 0.50 before volatility adjustment; extra exposure is limited to strong signals in calm trending regimes. Cap 1.00x per market; no forced minimum. Same-direction target-change threshold reduced from 0.12x to 0.03x; exits and reversals remain valid. Missing/invalid/stale market data does not trigger a new target. Arena order and ping signature schema, 15-minute wait and 61-second order spacing preserved; no SDK, agent, key or workflow changes.

## Historical replay (actual market data)
Source: Hyperliquid public candleSnapshot, BTC/ETH/SOL 4h OHLCV, downloaded 2027-01-01. Each monthly window is evaluated independently, flat at start, with up to 60 prior closed candles. Baseline runs the original signal, risk and 0.60x cap / 0.12x deadband on the same 4h inputs (not a reproduction of the old 5m live run). Candidate uses revised risk and target mapping. Next-bar-open entry; target held until changed. One-way turnover fee 0.05%; final flatten fee included. No intrabar stop/take enforcement, funding, slippage or live Arena fill behavior modeled. Returns compound using interval exposure; drawdown is sampled at 4h boundaries. Counts are target changes, not completed round-trip trades. Not independent out-of-sample validation: this data informed the sizing choice.

| Month (UTC) | Asset | Changes old/new | Return old/new (%) | Drawdown old/new (%) |
|---|---|---:|---:|---:|
| 2026-11 | BTC | 45 / 62 | 2.8378 / 1.7339 | 1.3875 / 0.9614 |
| 2026-11 | ETH | 46 / 53 | 3.0909 / 2.2456 | 1.9551 / 1.7040 |
| 2026-11 | SOL | 55 / 58 | 0.7287 / 0.2330 | 2.4875 / 1.7872 |
| 2026-12 | BTC | 44 / 51 | 2.4393 / 1.4939 | 1.2908 / 1.0071 |
| 2026-12 | ETH | 57 / 62 | -1.3680 / -0.8918 | 3.1854 / 2.2456 |
| 2026-12 | SOL | 55 / 59 | 1.2962 / 0.8110 | 2.9604 / 2.3104 |

Summary: 302 → 345 target changes across six asset-month replays. Active intervals unchanged. Drawdown decreased in 6/6 samples; return improved in 1/6 and declined in 5/6. Candidate maximum sampled drawdown 2.3104% versus 3.1854% baseline. This is a trade-off, not evidence of superior profitability.

## Local practice (actual public snapshots, no Arena orders)
| Asset | UTC observed | Last closed candle open (UTC) | Candles | Action | Target |
|---|---|---|---:|---|---:|
| BTC | 2027-01-01T09:59:44.501Z | 2027-01-01T04:00:00.000Z | 60 | flat | 0.00 |
| ETH | 2027-01-01T09:59:44.793Z | 2027-01-01T04:00:00.000Z | 60 | flat | 0.00 |
| SOL | 2027-01-01T09:59:43.998Z | 2027-01-01T04:00:00.000Z | 60 | flat | 0.00 |

All three were valid flat signals, not forced entries. These are local practice observations, not Arena Garage practice laps. No wallet keys used and no live orders sent. Three Garage laps must still be completed and recorded by the user.

## Verification
- TypeScript compile: passed for agent, arena, strategy, data, journal, practice, backtest and tests.
- Unit tests: 5 passed, 0 failed (direction and stop geometry; base and cap; sub-0.10 sizing; invalid hold and flat exit; deadband, reversal and excess reduction).
- Original SDK, agent.ts, journal.ts, signal.ts, regime.ts and package.json unchanged. Workflow absent from supplied ZIP, so live GitHub/Studio configuration was not inspected.
- In-memory held target is reset on process restart; actual Arena reconciliation and stop/take execution remain unverified. Stop/take values are informational in this Arena order path.

## Reproduce
Run after installing dependencies:
- `npx tsx --test strategy.test.ts`
- `npm run practice -- BTC` (also ETH, SOL)
- `npm run backtest -- BTC 90 30` (rolling dates, not the exact historical windows)
- `npm run backtest -- BTC path/to/BTC.json 2026-11-01 2026-12-01` (repeat for December and other assets, using archived 4h candles; original racer module may be selected via BACKTEST_BASELINE_MODULE with its original dependencies).

Exact archived candle file SHA-256 hashes:
- BTC.json: `df6560960853ddc29e52de09287b00e2abfe9a343d6976c5f1a5a8f51b8ac6de`
- ETH.json: `6138e8dcc38792ec76f532032e1aa5b89f4346372019255845124c15aecd2efc`
- SOL.json: `aa4a1cf2c2ea865a0d652b24704c3fea9abd454a8a8b7f338ca0ade16e11b1bd`
