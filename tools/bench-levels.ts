/**
 * How strong is each bot level? A Hard-strength player (heuristicBot) sits with three bots of one level.
 * 25% wins = even; higher = the level is easier. N games per level (env N, default 200).
 */
import { BOT_LEVELS, heuristicBot, playBotGame, type BotLevel } from '../packages/engine/src/index';
const N = Number(process.env.N ?? 200);
for (const level of Object.keys(BOT_LEVELS) as BotLevel[]) {
  let wins = 0,
    done = 0,
    turns = 0;
  for (let i = 0; i < N; i++) {
    const seat = i % 4;
    const bots = [0, 1, 2, 3].map((j) => (j === seat ? heuristicBot : BOT_LEVELS[level]));
    const r = playBotGame({ seed: `lvl-${i}`, bots });
    if (r.state.winner === null) continue;
    done++;
    turns += r.state.turn.number;
    if (r.state.winner === seat) wins++;
  }
  console.log(
    `${level.padEnd(7)} a Hard player wins ${((100 * wins) / done).toFixed(0)}% vs three of them; game ${(turns / done).toFixed(0)} turns`,
  );
}
