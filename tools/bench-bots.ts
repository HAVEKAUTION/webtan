import { checkInvariants, hardBot, heuristicBot, playBotGame } from '../packages/engine/src/index';
const N = Number(process.env.N ?? 200);
let wins = 0,
  done = 0,
  stuck = 0,
  turns = 0;
for (let i = 0; i < N; i++) {
  const seat = i % 4;
  const bots = [0, 1, 2, 3].map((j) => (j === seat ? hardBot : heuristicBot));
  const r = playBotGame({ seed: `bench-${i}`, bots });
  if (r.state.winner === null) {
    stuck++;
    continue;
  }
  const bad = checkInvariants(r.state);
  if (bad.length) {
    console.log('INVARIANT', i, bad);
  }
  done++;
  turns += r.state.turn.number;
  if (r.state.winner === seat) wins++;
}
console.log(
  `hard won ${wins}/${done} (${((100 * wins) / done).toFixed(1)}%, 25% = even); unfinished ${stuck}; avg turns ${(turns / done).toFixed(0)}`,
);
