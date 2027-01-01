import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";
import type { Regime } from "./regime.js";

function atr(
  candles: Snapshot["candles"],
  period = 20
): number {
  if (candles.length < period + 1) return 0;

  let sum = 0;

  for (let i = candles.length - period; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    const tr = Math.max(
      current.h - current.l,
      Math.abs(current.h - previous.c),
      Math.abs(current.l - previous.c)
    );

    sum += tr;
  }

  return sum / period;
}

export function sizeAndStops(
  snap: Snapshot,
  sig: Signal,
  regime: Regime
): { size: number; stop: number; take: number } {
  const candles = snap.candles;

  if (candles.length < 21) {
    return { size: 0, stop: 0, take: 0 };
  }

  const lastClose = candles[candles.length - 1].c;
  const atrValue = atr(candles);

  if (
    !Number.isFinite(lastClose) ||
    lastClose <= 0 ||
    !Number.isFinite(atrValue) ||
    atrValue <= 0
  ) {
    return { size: 0, stop: lastClose, take: lastClose };
  }

  const BASE_SIZE = 0.20;
  const atrPct = atrValue / lastClose;
  const strength = Math.max(0, Math.min(0.90, sig.strength));
  // Only strong signals in calm trending conditions receive extra exposure.
  const calm = regime === "trending" ? Math.max(0, Math.min(1, (0.012 - atrPct) / 0.008)) : 0;
  const baseSize = BASE_SIZE * (strength / 0.50) +
    0.64 * Math.pow(Math.max(0, (strength - 0.70) / 0.20), 3) * calm;

  let volatilityFactor = 1;

  if (regime === "volatile") volatilityFactor = 0.55;
  else if (regime === "ranging") volatilityFactor = 0.80;
  else if (regime === "unknown") volatilityFactor = 0.65;

  if (atrPct >= 0.02) volatilityFactor *= 0.75;

  const size = Math.max(
    0,
    Math.min(1.00, baseSize * volatilityFactor)
  );

  const direction = sig.bias === "long" ? 1 : -1;

  const stopDistance = atrValue * 1.5;
  const takeDistance = atrValue * 2;

  const stop = lastClose - direction * stopDistance;
  const take = lastClose + direction * takeDistance;

  return { size, stop, take };
}
