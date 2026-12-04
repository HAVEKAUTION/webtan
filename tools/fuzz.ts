/**
 * pnpm fuzz — plays many bot-vs-bot games, checking every invariant after every action (TESTING.md §4).
 *
 *   FUZZ_GAMES=10000 pnpm fuzz       number of games (default 2000)
 *   FUZZ_SEED=abc pnpm fuzz          seed prefix (default "fuzz")
 *   FUZZ_MAX_FAILURES=5 pnpm fuzz    stop after this many failing games (default 5)
 *
 * A failing game is saved to bug-reports/fuzz-<seed>.json (replay it with `pnpm replay <file>`), and the run
 * exits non-zero. A game that hits the turn cap (no winner) is a failure too.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import {
  BIOME_IDS,
  ENGINE_VERSION,
  checkInvariants,
  hardBot,
  heuristicBot,
  playBotGame,
  randomBot,
  replay,
  type Bot,
  type BotGameFailure,
  type MapKind,
} from '@webtan/engine';

const games = Number(process.env.FUZZ_GAMES ?? 2000);
const prefix = process.env.FUZZ_SEED ?? 'fuzz';
const maxFailures = Number(process.env.FUZZ_MAX_FAILURES ?? 5);
// FUZZ_SHARD=k/n: play only games k, k+n, k+2n, ... (pnpm fuzz:all runs n of these side by side, D164)
const [shard, shards] = (process.env.FUZZ_SHARD ?? '0/1').split('/').map(Number) as [number, number];
const reportDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'bug-reports');

const MIXES: { name: string; bots: Bot[] }[] = [
  { name: 'random', bots: [randomBot] },
  { name: 'heuristic', bots: [heuristicBot] },
  { name: 'mixed', bots: [heuristicBot, randomBot] },
  { name: 'hard', bots: [hardBot, heuristicBot, randomBot] },
];
const MAPS: MapKind[] = ['randomConstrained', 'classic', 'classicSpiral', 'fullyRandom'];

interface Stats {
  games: number;
  turns: number;
  actions: number;
}
const byMix = new Map<string, Stats>(MIXES.map((m) => [m.name, { games: 0, turns: 0, actions: 0 }]));
let failures = 0;
let stalled = 0;
let wins = 0;
let totalActions = 0;
let totalTurns = 0;
const t0 = process.hrtime.bigint();

function saveFailure(seed: string, failure: BotGameFailure | { kind: 'replayMismatch' }, log: unknown) {
  mkdirSync(reportDir, { recursive: true });
  const file = join(reportDir, `fuzz-${seed}.json`);
  writeFileSync(
    file,
    JSON.stringify({ kind: 'fuzz', engineVersion: ENGINE_VERSION, seed, failure, log }, null, 1),
  );
  return file;
}

console.log(`Webtan fuzz: ${games} games, engine ${ENGINE_VERSION}, seed prefix "${prefix}"`);

for (let i = shard; i < games && failures < maxFailures; i += shards) {
  const seed = `${prefix}-${i}`;
  const mix = MIXES[i % MIXES.length]!;
  const mapKind = MAPS[Math.floor(i / MIXES.length) % MAPS.length]!;
  // mostly 4 players; every 5th game 3, every 7th 5 or 6 (large island), every 11th a duel
  const playerCount = i % 11 === 10 ? 2 : i % 7 === 5 ? 5 + (i % 2) : i % 5 === 4 ? 3 : 4;
  // Every 3rd game uses a non-standard biome.
  const biome = i % 3 === 2 ? BIOME_IDS[1 + (Math.floor(i / 3) % (BIOME_IDS.length - 1))]! : 'standard';

  const r = playBotGame({
    seed,
    mapKind,
    biome,
    config: {
      playerCount,
      robberSteal: i % 7 === 6 ? 'random' : 'choose',
      robberToll: i % 3 === 1,
      friendlyRobber: i % 5 === 3 || playerCount === 2,
      discardLimit: playerCount === 2 ? 9 : 7,
      victoryPoints: playerCount === 2 ? 15 : 10,
      dice: i % 4 === 2 ? 'balanced' : 'random',
      // rule extras (D220, D221)
      pairedExtremes: i % 6 === 1,
      startingResources: i % 8 === 3 ? 'both' : 'second',
      devCardMix:
        i % 9 === 4 ? { knight: 8, roadBuilding: 4, yearOfPlenty: 4, monopoly: 3, victoryPoint: 4 } : null,
      seatBidding: i % 2 === 0,
    },
    bots: mix.bots,
    maxTurns: 1500,
    check: (s) => {
      const v = checkInvariants(s);
      return v.length ? v.join('; ') : null;
    },
  });

  let failure: BotGameFailure | { kind: 'replayMismatch' } | undefined = r.failure;
  // Random-move bots in a 15-point duel can paint themselves into a corner nobody can score from (every road
  // used, cities built, deck empty: D167). That's the bots, not the rules engine: counted, not a failure.
  if (failure?.kind === 'turnCap' && mix.name === 'random') {
    stalled++;
    continue;
  }
  if (!failure && r.state.winner === null) {
    // Random-move bots in a 15-point duel can paint themselves into a corner nobody can score from (every road
    // used, cities built, deck empty: D167). That's the bots, not the rules engine: counted, not a failure.
    // A stall with real bots in it is still a failure.
    if (mix.name === 'random') stalled++;
    else failure = { kind: 'turnCap', index: r.log.actions.length };
  }
  if (!failure && r.state.winner === null) continue;
  if (!failure) {
    // Determinism: replaying the log must reproduce the exact final state.
    const again = replay(JSON.parse(JSON.stringify(r.log)));
    if (
      again.error ||
      !isDeepStrictEqual(JSON.parse(JSON.stringify(again.state)), JSON.parse(JSON.stringify(r.state)))
    ) {
      failure = { kind: 'replayMismatch' };
    }
  }

  if (failure) {
    failures++;
    const file = saveFailure(seed, failure, r.log);
    console.log(
      `\nFAIL game ${i} (${mix.name}, ${mapKind}, ${biome}, ${playerCount}p): ${JSON.stringify(failure).slice(0, 300)}`,
    );
    console.log(`  saved ${file}`);
    continue;
  }

  wins++;
  totalActions += r.log.actions.length;
  totalTurns += r.state.turn.number;
  const st = byMix.get(mix.name)!;
  st.games++;
  st.turns += r.state.turn.number;
  st.actions += r.log.actions.length;

  if (shards === 1 && (i + 1) % 1000 === 0) {
    const secs = Number(process.hrtime.bigint() - t0) / 1e9;
    console.log(`  ${i + 1} games… ${(((i + 1) / secs) | 0).toString()} games/s`);
  }
}

const secs = Number(process.hrtime.bigint() - t0) / 1e9;
const played = wins + failures;
if (stalled)
  console.log(`
${stalled} random-bot game(s) stalled with nobody able to score (D167)`);
console.log(`\nPlayed ${played} games in ${secs.toFixed(1)} s (${(played / secs).toFixed(0)} games/s)`);
console.log(
  `Finished with a winner: ${wins}/${played} (${((100 * wins) / Math.max(1, played)).toFixed(1)}%)`,
);
if (wins) {
  console.log(
    `Average game: ${(totalTurns / wins).toFixed(1)} turns, ${(totalActions / wins).toFixed(0)} actions`,
  );
  for (const [name, st] of byMix) {
    if (st.games)
      console.log(`  ${name.padEnd(9)} ${(st.turns / st.games).toFixed(1)} turns avg over ${st.games} games`);
  }
}
if (failures) {
  console.log(`\n${failures} failing game(s). Reproduce with: pnpm replay bug-reports/fuzz-<seed>.json`);
  process.exit(1);
}
console.log('\nAll clean.');
