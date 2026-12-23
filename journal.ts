/*
 * TELEMETRY · every decision with its inputs, and its outcome when the next round arrives.
 * The file is a JSON Lines log (journal.jsonl). Each decision is written first.
 * When the next market snapshot arrives the caller should invoke `recordOutcome`
 * with the same snapshot (or at least the same timestamp) and the profit/loss of the trade.
 * The outcome line contains a reference to the original decision via the `at` timestamp.
 */
import { appendFile } from "node:fs/promises";
import type { Decision, Snapshot } from "./racer.js";

// Keep a tiny in‑memory map of the last decision timestamp for each asset.
// When the next round arrives we can match the outcome to the original decision.
const pending: Record<string, string> = {};

/**
 * Record a decision together with the market inputs that produced it.
 * The function writes a JSON line containing the snapshot timestamp, asset,
 * price (last candle close) and all fields of the Decision.
 * It also stores the timestamp so that `recordOutcome` can later link the result.
 */
export async function record(snap: Snapshot, d: Decision) {
  const price = snap.candles[snap.candles.length - 1]?.c ?? null;
  const at = new Date().toISOString();
  // Save the timestamp for later outcome linking.
  pending[snap.asset] = at;
  const entry = { at, asset: snap.asset, price, ...d };
  await appendFile("journal.jsonl", JSON.stringify(entry) + "\n");
}

/**
 * Record the outcome (profit or loss) of the previously recorded decision.
 * `outcome` should be the P/L expressed in the quote currency (positive = profit).
 * The function looks up the stored timestamp for the asset and writes a new line
 * that references it. After writing, the pending entry is cleared.
 */
export async function recordOutcome(asset: string, outcome: number) {
  const at = pending[asset];
  if (!at) {
    throw new Error(`No pending decision found for asset ${asset}`);
  }
  const entry = { at, asset, outcome };
  await appendFile("journal.jsonl", JSON.stringify(entry) + "\n");
  delete pending[asset];
}
