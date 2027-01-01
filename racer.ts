import { regimeOf } from "./regime.js";
import { signal } from "./signal.js";
import { sizeAndStops } from "./risk.js";

export type Candle = {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
};

export type Snapshot = {
  asset: string;
  interval: string;
  candles: Candle[];
  funding?: number;
  openInterest?: number;
};

export type Decision = {
  action: "long" | "short" | "flat";
  size: number;
  stop: number | null;
  take: number | null;
  reason: string;
  hold?: boolean;
};

export function parseSnapshot(text: string): Snapshot {
  const start = text.indexOf("{");

  const s = JSON.parse(
    start >= 0 ? text.slice(start) : text
  ) as Partial<Snapshot> & { closes?: number[] };

  const candles =
    s.candles ??
    (s.closes ?? []).map((c, i) => ({
      t: i,
      o: c,
      h: c,
      l: c,
      c,
      v: 0
    }));

  return {
    asset: String(s.asset ?? "BTC"),
    interval: String(s.interval ?? "5m"),
    candles,
    funding: s.funding,
    openInterest: s.openInterest
  };
}

export async function decide(snap: Snapshot): Promise<Decision> {
  if (snap.candles.length < 30 || snap.candles.some((c, i) =>
    ![c.t,c.o,c.h,c.l,c.c,c.v].every(Number.isFinite) ||
    c.l <= 0 || c.l > Math.min(c.o,c.c) || c.h < Math.max(c.o,c.c) || c.v < 0 ||
    (i > 0 && c.t <= snap.candles[i-1].t))) {
    return {
      action: "flat",
      size: 0,
      stop: null,
      take: null,
      reason: "Insufficient or invalid candles; keep existing target.",
      hold: true
    };
  }

  const regime = regimeOf(snap);
  const sig = signal(snap, regime);

  if (sig.bias === "flat") {
    return {
      action: "flat",
      size: 0,
      stop: null,
      take: null,
      reason: sig.reason
    };
  }

  const risk = sizeAndStops(snap, sig, regime);

  if (!Number.isFinite(risk.size) || risk.size <= 0 || !Number.isFinite(risk.stop) || !Number.isFinite(risk.take)) {
    return {
      action: "flat",
      size: 0,
      stop: null,
      take: null,
      reason: "Position size unavailable; keep existing target.",
      hold: true
    };
  }

  return {
    action: sig.bias,
    ...risk,
    reason: `${sig.reason} | strength=${sig.strength.toFixed(2)}`
  };
}

/** Absolute signed position target; null means do not submit an order. */
export function targetForDecision(d: Decision, previous?: number): number | null {
  if (d.hold) return null;
  if (d.action === "flat") return 0;
  if (!Number.isFinite(d.size) || d.size < 0) return null;
  const target = Math.round(Math.min(1, d.size) * 100) / 100 *
    (d.action === "long" ? 1 : -1);
  // Only suppress insignificant same-direction adjustments, not exits or reversals.
  if (previous !== undefined && Math.abs(previous) <= 1 &&
      target !== 0 && previous !== 0 && Math.sign(target) === Math.sign(previous) &&
      Math.abs(target - previous) < 0.03 - 1e-9) return previous;
  return target;
}
