/*
 * PIT STRATEGY · what kind of market is this?
 * Classify the market based on recent price action.
 *   • trending – price moves consistently up or down (EMA slope large).
 *   • ranging – price stays within a tight band (low volatility).
 *   • volatile – price swings a lot but without a clear direction.
 */
import type { Snapshot } from "./racer.js";

export type Regime = "trending" | "ranging" | "volatile" | "unknown";

/**
 * Simple regime classifier.
 * Uses the last 20 candles to compute a 20‑period EMA and its slope.
 * Uses the last 5 candles to compute an average true range (ATR).
 * Thresholds are chosen as sensible defaults; they can be tuned later.
 */
export function regimeOf(snap: Snapshot): Regime {
  const candles = snap.candles;
  if (candles.length < 20) return "unknown";

  // ----- EMA (20) -----
  const k = 2 / (20 + 1);
  let ema = candles[0].c; // start EMA with first close
  for (let i = 1; i < candles.length; i++) {
    ema = candles[i].c * k + ema * (1 - k);
  }
  // slope: difference between last EMA and EMA 5 candles ago
  const emaPast = (() => {
    let e = candles[0].c;
    for (let i = 1; i < candles.length - 5; i++) {
      e = candles[i].c * k + e * (1 - k);
    }
    return e;
  })();
  const slope = (ema - emaPast) / emaPast; // relative change

  // ----- ATR (5) -----
  const recent = candles.slice(-5);
  let trSum = 0;
  for (let i = 0; i < recent.length; i++) {
    const c = recent[i];
    const prev = i > 0 ? recent[i - 1] : c;
    const tr = Math.max(
      c.h - c.l,
      Math.abs(c.h - prev.c),
      Math.abs(c.l - prev.c)
    );
    trSum += tr;
  }
  const atr = trSum / recent.length;
  const price = candles[candles.length - 1].c;

  // ----- thresholds -----
  const trendThreshold = 0.001; // 0.1% change over 5 candles
  const volatileThreshold = 0.005 * price; // 0.5% of price as ATR

  if (Math.abs(slope) > trendThreshold) return "trending";
  if (atr > volatileThreshold) return "volatile";
  return "ranging";
}
