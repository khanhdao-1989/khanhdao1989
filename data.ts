/*
 * AERODYNAMICS · market data for practice and backtests.
 * Candles come from Hyperliquid's public API (no key needed).
 * Funding and open interest are also pulled from Hyperliquid's meta endpoint.
 */
import type { Candle, Snapshot } from "./racer.js";

export async function candles(asset: string, interval = "4h", days = 120): Promise<Candle[]> {
  const endTime = Date.now();
  const startTime = endTime - days * 864e5;
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "candleSnapshot", req: { coin: asset, interval, startTime, endTime } }),
  });
  if (!r.ok) throw new Error(`market data answered ${r.status}`);
  const rows = (await r.json()) as { t: number; o: string; h: string; l: string; c: string; v: string }[];
  return rows.map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v }));
}

/**
 * Fetch funding rate and open interest for a given asset.
 * The "metaAndAssetCtxs" endpoint returns two parallel arrays:
 *   1. universe – list of assets in order
 *   2. asset contexts – objects containing funding, openInterest, etc.
 * We locate the index of the requested asset in the universe and read the matching
 * values from the second array.
 */
async function fetchFundingAndOi(asset: string): Promise<{ funding?: number; openInterest?: number }> {
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "metaAndAssetCtxs" }),
  });
  if (!r.ok) throw new Error(`meta data answered ${r.status}`);
  const [universe, contexts] = (await r.json()) as [
    { name: string }[],
    { funding?: number; openInterest?: number }[]
  ];
  const idx = universe.findIndex(u => u.name === asset);
  if (idx === -1) return {};
  const ctx = contexts[idx] ?? {};
  return { funding: ctx.funding, openInterest: ctx.openInterest };
}

export async function snapshot(asset: string, interval = "4h"): Promise<Snapshot> {
  const candlesData = await candles(asset, interval, 20);
  const recentCandles = candlesData.slice(-60);
  const { funding, openInterest } = await fetchFundingAndOi(asset);
  return { asset, interval, candles: recentCandles, funding, openInterest };
}
