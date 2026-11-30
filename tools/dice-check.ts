/** Dice fairness check: tallies every roll across many bot games (and saved LAN logs) vs the expected odds. */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { heuristicBot, playBotGame, replay } from '@webtan/engine';

const games = Number(process.env.GAMES ?? 400);
const counts = Array<number>(13).fill(0);
for (let i = 0; i < games; i++) {
  const { state } = playBotGame({
    seed: `dice-${i}`,
    mapKind: 'randomConstrained',
    bots: [heuristicBot, heuristicBot, heuristicBot, heuristicBot],
  });
  state.stats.rolls.forEach((n, k) => (counts[k] = counts[k]! + n));
}
const lan = Array<number>(13).fill(0);
if (existsSync('logs')) {
  for (const f of readdirSync('logs')) {
    const r = replay(JSON.parse(readFileSync(`logs/${f}`, 'utf8')));
    r.state.stats.rolls.forEach((n, k) => (lan[k] = lan[k]! + n));
  }
}
for (const [label, c] of [
  ['bot games', counts],
  ['LAN logs', lan],
] as const) {
  const total = c.reduce((a, b) => a + b, 0);
  let chi = 0;
  console.log(`\n${label}: ${total} rolls`);
  for (let n = 2; n <= 12; n++) {
    const exp = (total * (6 - Math.abs(7 - n))) / 36;
    chi += exp ? (c[n]! - exp) ** 2 / exp : 0;
    console.log(`  ${String(n).padStart(2)}: ${String(c[n]).padStart(6)}  expected ${exp.toFixed(1)}`);
  }
  console.log(`  chi-square ${chi.toFixed(1)} (10 d.o.f.; above ~23 would be suspicious at 1%)`);
}
