/*
 * TEST TRACK · replays your racer on past candles.
 * Run it with: npm run backtest
 * This version adds realistic fees, calculates the worst drawdown, and
 * uses data that was not part of the tuning period (the last 60 days).
 */
import { candles } from "./data.js";
import { decide } from "./racer.js";

const asset = process.argv[2] ?? "BTC";
// 4‑hour candles, 180 days total
const all = await candles(asset, "4h", 180);

// We keep the first 120 days for tuning, test on the last 60 days
const tuningEnd = 120 * 4; // 4‑hour candles per day
const testData = all.slice(tuningEnd);

let equity = 1; // start with 1 unit of equity
let trades = 0;
let wins = 0;
let maxEquity = equity;
let worstDrawdown = 0;

const feeRate = 0.001; // 0.1% per trade (both entry and exit)

for (let i = 60; i < testData.length - 1; i++) {
  const snap = {
    asset,
    interval: "4h",
    candles: testData.slice(i - 60, i + 1),
  };
  const d = await decide(snap);
  if (d.action === "flat") continue;

  const entryPrice = testData[i].c;
  const exitPrice = testData[i + 1].c;
  const direction = d.action === "long" ? 1 : -1;

  // gross move
  const grossMove = (exitPrice - entryPrice) / entryPrice * direction * d.size;
  // subtract fees (entry + exit)
  const netMove = grossMove - feeRate * d.size * 2;

  equity *= 1 + netMove;
  trades++;
  if (netMove > 0) wins++;

  if (equity > maxEquity) maxEquity = equity;
  const drawdown = (maxEquity - equity) / maxEquity;
  if (drawdown > worstDrawdown) worstDrawdown = drawdown;
}

const winRate = trades ? Math.round((wins / trades) * 100) : 0;
const totalReturn = ((equity - 1) * 100).toFixed(1);
const drawdownPct = (worstDrawdown * 100).toFixed(1);

console.log(`${asset} · ${trades} trades · win rate ${winRate}% · return ${totalReturn}% · worst drawdown ${drawdownPct}%`);
