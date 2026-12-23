/*
 * ENGINE · the signal: what makes your racer move.
 * Implements the 20‑period EMA trend with a 5‑period RSI filter.
 * Added simple momentum check to avoid flat periods when price is stagnant.
 */
import type { Snapshot } from "./racer.js";
import type { Regime } from "./regime.js";

export type Signal = { bias: "long" | "short" | "flat"; strength: number; reason: string };

/** simple moving average of the last n close prices */
const sma = (closes: number[], n: number): number => {
  if (closes.length < n) return closes.reduce((a, b) => a + b, 0) / closes.length;
  return closes.slice(-n).reduce((a, b) => a + b, 0) / n;
};

/** 5‑period relative strength index */
const rsi5 = (closes: number[]): number => {
  if (closes.length < 6) return 50; // not enough data, neutral
  const gains: number[] = [];
  const losses: number[] = [];
  for (let i = closes.length - 6; i < closes.length - 1; i++) {
    const diff = closes[i + 1] - closes[i];
    if (diff > 0) gains.push(diff);
    else losses.push(-diff);
  }
  const avgGain = gains.reduce((a, b) => a + b, 0) / 5;
  const avgLoss = losses.reduce((a, b) => a + b, 0) / 5;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
};

/** simple momentum: price change over last n candles */
const momentum = (closes: number[], n: number): number => {
  if (closes.length < n + 1) return 0;
  const start = closes[closes.length - n - 1];
  const end = closes[closes.length - 1];
  return (end - start) / start; // relative change
};

export function signal(snap: Snapshot, regime: Regime): Signal {
  const closes = snap.candles.map(c => c.c);
  const ema20 = sma(closes, 20);
  const rsi = rsi5(closes);
  const lastPrice = closes[closes.length - 1];

  // RSI filter first
  if (rsi < 30 || rsi > 70) {
    return {
      bias: "flat",
      strength: 0,
      reason: `RSI ${rsi.toFixed(1)} out of 30–70 range, avoiding over‑extension.`,
    };
  }

  // Add momentum check: need at least 1% move over last 5 candles
  const mom = momentum(closes, 5);
  if (Math.abs(mom) < 0.01) {
    return {
      bias: "flat",
      strength: 0,
      reason: `Momentum ${ (mom * 100).toFixed(2) }% too low, price is stagnant.`,
    };
  }

  if (lastPrice > ema20) {
    return {
      bias: "long",
      strength: 1,
      reason: `Price ${lastPrice.toFixed(2)} above 20‑EMA ${ema20.toFixed(2)} with RSI ${rsi.toFixed(1)} and momentum ${(mom * 100).toFixed(2)}%.`,
    };
  }
  if (lastPrice < ema20) {
    return {
      bias: "short",
      strength: 1,
      reason: `Price ${lastPrice.toFixed(2)} below 20‑EMA ${ema20.toFixed(2)} with RSI ${rsi.toFixed(1)} and momentum ${(mom * 100).toFixed(2)}%.`,
    };
  }

  return {
    bias: "flat",
    strength: 0,
    reason: `Price equals 20‑EMA (${ema20.toFixed(2)}), no clear trend.`,
  };
}
