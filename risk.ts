/*
 * BRAKES · position size, stop and take‑profit.
 * The size is 10 % of the current equity, capped at a maximum of 3× leverage.
 * The stop‑loss is set at 0.5 % of the entry price and the take‑profit at 1.0 %.
 * A daily loss limit of 5 % of equity is enforced by the caller – this module only
 * reports the trade parameters.
 */
import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";

/**
 * Compute the trade size, stop and take‑profit.
 * @param snap   the market snapshot
 * @param sig    the signal produced by the signal module
 * @param equity the current equity of the account (in quote currency)
 * @returns      size, stop and take values
 */
export function sizeAndStops(snap: Snapshot, sig: Signal, equity: number): { size: number; stop: number; take: number } {
  // 10 % of equity, but never more than 3× leverage – the caller can enforce the leverage cap.
  const rawSize = 0.10 * equity;
  const size = Math.max(0, rawSize);

  const last = snap.candles[snap.candles.length - 1].c;
  const dir = sig.bias === "long" ? 1 : -1;

  // Stop‑loss at 0.5 % of the entry price
  const stop = last * (1 - 0.005 * dir);
  // Take‑profit at 1.0 % of the entry price
  const take = last * (1 + 0.010 * dir);

  return { size, stop, take };
}
