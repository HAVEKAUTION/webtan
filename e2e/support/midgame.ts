/**
 * A saved local game paused at a busy moment: your turn (seat 0, human), dice rolled, a hand of 7+ cards. Built by
 * letting the normal bot play every seat, so it is a real game, then handed to the page as its save file.
 */
import {
  DEFAULT_CONFIG,
  Rng,
  createGame,
  generateMap,
  heuristicBot,
  legalActions,
  mapSizeFor,
  newLog,
  nextActor,
  seedRng,
  applyAction,
  totalCards,
  viewFor,
  type GameState,
} from '../../packages/engine/src';

export function midgameSave(seed = 'layout-1') {
  return botsUntil(
    seed,
    (state) =>
      state.phase.kind === 'main' &&
      state.turn.active === 0 &&
      !state.tradeOffer &&
      totalCards(state.players[0]!.resources) >= 7,
  );
}

/** Your turn, before the roll, holding no Knight (Roll for me rolls straight away, D229). */
export function preRollSave(seed = 'preroll-1') {
  return botsUntil(
    seed,
    (state) =>
      state.phase.kind === 'preRoll' &&
      state.turn.active === 0 &&
      state.turn.number > 2 &&
      !state.players[0]!.devCards.includes('knight'),
  );
}

/** A finished game: the win screen shows on Continue (visual review of the end-of-game screen, D232). */
export function finishedSave(seed = 'end-1') {
  return botsUntil(seed, (state) => state.phase.kind === 'gameOver');
}

/** Your first setup turn, after at least one other player has built (so some corners are crossed out). */
export function setupSave(seed = 'setup-1') {
  return botsUntil(
    seed,
    (state) => state.phase.kind === 'setup' && state.turn.active === 0 && state.vertices.some(Boolean),
  );
}

/** Setup with a bot to move: bots play on as soon as the game opens, so their notes and the status line show. */
export function botTurnSave(seed = 'setup-2') {
  return botsUntil(
    seed,
    // three settlements down, a bot to move: with this seed the next three placements are all bots'
    (state) =>
      state.phase.kind === 'setup' && state.turn.active !== 0 && state.vertices.filter(Boolean).length === 3,
  );
}

/** Five players, your chance to build between turns (RULES §4.4, D267). */
export function specialBuildSave(seed = 'sbp-1') {
  return botsUntil(
    seed,
    (state) => state.phase.kind === 'specialBuild' && state.turn.active === 0 && state.turn.number > 4,
    5,
  );
}

function botsUntil(seed: string, ready: (s: GameState) => boolean, playerCount = 4) {
  const config = { ...DEFAULT_CONFIG, playerCount, specialBuild: true };
  const map = generateMap('randomConstrained', seed, { biome: 'standard', size: mapSizeFor(playerCount) });
  const log = newLog(config, map, seed);
  let state = createGame(config, map, seed);
  const rng = new Rng(seedRng(`${seed}#bots`));
  for (let i = 0; i < 20000; i++) {
    if (ready(state)) break;
    const p = nextActor(state);
    if (p === null) throw new Error('game ended before the wanted moment');
    const action = heuristicBot(viewFor(state, p), legalActions(state, p), rng);
    const r = applyAction(state, action);
    if (!r.ok) throw new Error(r.error.message);
    state = r.state;
    log.actions.push(action);
  }
  const names = ['Red', 'Blue bot', 'Orange bot', 'White bot', 'Green bot'].slice(0, playerCount);
  return {
    log,
    seats: names.map((name, i) => ({ name, kind: i === 0 ? 'human' : 'bot', connected: true, color: i })),
    botDelayMs: 600,
    botLevel: 'normal',
    turnSeconds: 0,
  };
}

/** A bot's trade offer waiting on your answer (seat 0), for the counter-offer test (owner 2026-12-03). */
export function offerToYouSave(seed = 'offer-1') {
  return botsUntil(
    seed,
    (state) =>
      state.phase.kind === 'main' &&
      !!state.tradeOffer &&
      state.tradeOffer.from !== 0 &&
      !state.tradeOffer.getAny &&
      state.tradeOffer.to.includes(0) &&
      state.tradeOffer.responses[0] === 'pending',
  );
}
