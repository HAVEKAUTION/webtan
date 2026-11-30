export type { Bot } from './common';
export { randomBot } from './random';
export { heuristicBot } from './heuristic';
export {
  playBotGame,
  nextActor,
  type BotGameOptions,
  type BotGameResult,
  type BotGameFailure,
} from './runner';
