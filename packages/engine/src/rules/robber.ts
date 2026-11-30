/** The robber: discard, move, steal (RULES §6). */
import { ruleError } from '../errors';
import type { GameState } from '../state';
import { RESOURCES, totalCards, type HexId, type PlayerId, type Resource } from '../types';
import { player, publicPoints, requireActive, resumePhase, type Ctx, type Handler } from './common';

export const discard: Handler<'discard'> = (s, a, ctx) => {
  if (s.phase.kind !== 'discard') return ruleError('WRONG_PHASE', 'Nobody needs to discard right now.');
  const need = s.phase.pending[a.player];
  if (need === undefined) return ruleError('NOT_DISCARDING', "You don't need to discard.");
  const pl = player(s, a.player);
  const give = a.resources;
  if (totalCards(give) !== need) {
    return ruleError('WRONG_DISCARD_COUNT', `You must discard exactly ${need} card${need === 1 ? '' : 's'}.`);
  }
  if (RESOURCES.some((r) => give[r] > pl.resources[r])) {
    return ruleError('NOT_ENOUGH_CARDS', "You don't have those cards.");
  }
  for (const r of RESOURCES) {
    pl.resources[r] -= give[r];
    s.bank[r] += give[r];
  }
  delete s.phase.pending[a.player];
  ctx.events.push({ type: 'Discarded', player: a.player, resources: { ...give } });
  if (Object.keys(s.phase.pending).length === 0) s.phase = { kind: 'moveRobber', source: 'seven' };
};

/** Opponents with a building on `hex` and at least one card (RULES §6.3). */
export function stealCandidates(s: GameState, p: PlayerId, hex: HexId): PlayerId[] {
  const out = new Set<PlayerId>();
  for (const v of s.board.topology.hexVertices[hex]!) {
    const b = s.vertices[v];
    if (b && b.owner !== p && totalCards(player(s, b.owner).resources) > 0) out.add(b.owner);
  }
  return [...out].sort((x, y) => x - y);
}

/** Friendly robber limit (RULES §6.8): opponents at or below this many public points are protected. */
export const FRIENDLY_ROBBER_MAX_VP = 2;

/** True if a protected opponent of `p` has a building on `hex` (friendly robber variant). */
function shelters(s: GameState, p: PlayerId, hex: HexId): boolean {
  return s.board.topology.hexVertices[hex]!.some((v) => {
    const b = s.vertices[v];
    return !!b && b.owner !== p && publicPoints(s, b.owner) <= FRIENDLY_ROBBER_MAX_VP;
  });
}

export function robberHexError(s: GameState, hex: unknown, p?: PlayerId) {
  if (typeof hex !== 'number' || !Number.isInteger(hex) || hex < 0 || hex >= s.board.hexes.length) {
    return ruleError('INVALID_ACTION', 'No such hex.');
  }
  if (hex === s.robberHex) return ruleError('ROBBER_SAME_HEX', 'The robber has to move to a different hex.');
  if (s.config.friendlyRobber && p !== undefined && shelters(s, p, hex)) {
    // The protection lifts only if it would leave the robber nowhere to go.
    const anyOpen = s.board.hexes.some((_, h) => h !== s.robberHex && !shelters(s, p, h));
    if (anyOpen)
      return ruleError(
        'ROBBER_FRIENDLY',
        `Friendly robber: players with ${FRIENDLY_ROBBER_MAX_VP} points or fewer can't be robbed.`,
      );
  }
  return null;
}

/** Moves one random card from the victim to the thief (RULES §6.3). */
function takeRandomCard(s: GameState, ctx: Ctx, thief: PlayerId, victimId: PlayerId, random: boolean): void {
  const victim = player(s, victimId);
  let k = ctx.rng.int(totalCards(victim.resources));
  let taken: Resource = 'lumber';
  for (const r of RESOURCES) {
    if (k < victim.resources[r]) {
      taken = r;
      break;
    }
    k -= victim.resources[r];
  }
  victim.resources[taken] -= 1;
  player(s, thief).resources[taken] += 1;
  ctx.events.push({ type: 'CardStolen', thief, victim: victimId, resource: taken, random });
}

export const moveRobber: Handler<'moveRobber'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  if (s.phase.kind !== 'moveRobber') return ruleError('WRONG_PHASE', "You can't move the robber right now.");
  const err = robberHexError(s, a.hex, a.player);
  if (err) return err;
  const source = s.phase.source;
  // RULES §6.5: the "random victim" table setting applies to a 7 only; a Knight's victim is always chosen.
  placeRobber(s, ctx, a.player, a.hex, s.config.robberSteal === 'random' && source === 'seven', source);
};

const KNIGHT_CHOOSES = () =>
  ruleError('KNIGHT_CHOOSES', 'With a Knight you choose where the robber goes and whom to rob.');

/**
 * Owner variant (RULES §12 "random robber", chosen in-game): instead of choosing, the player lets the engine
 * move the robber to a random other hex and rob a random eligible player there.
 */
export const randomRobber: Handler<'randomRobber'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  if (s.phase.kind !== 'moveRobber') return ruleError('WRONG_PHASE', "You can't move the robber right now.");
  if (s.phase.source === 'knight') return KNIGHT_CHOOSES();
  const hexes: number[] = [];
  for (let h = 0; h < s.board.hexes.length; h++) if (!robberHexError(s, h, a.player)) hexes.push(h);
  placeRobber(s, ctx, a.player, hexes[ctx.rng.int(hexes.length)]!, true, 'seven');
};

function placeRobber(
  s: GameState,
  ctx: Ctx,
  thief: PlayerId,
  hex: number,
  randomVictim: boolean,
  source: 'seven' | 'knight',
): void {
  s.robberHex = hex;
  s.robberOwner = thief;
  ctx.events.push({ type: 'RobberMoved', player: thief, hex });
  const candidates = stealCandidates(s, thief, hex);
  const a = { player: thief };
  if (candidates.length === 0) {
    ctx.events.push({ type: 'NoStealPossible', player: a.player });
    s.phase = resumePhase(s);
  } else if (randomVictim) {
    // Variant: the engine picks the victim at random among eligible players.
    takeRandomCard(s, ctx, a.player, candidates[ctx.rng.int(candidates.length)]!, true);
    s.phase = resumePhase(s);
  } else {
    s.phase = { kind: 'steal', candidates, source };
  }
}

/** Owner variant (RULES §6.3): the thief lets fate pick which eligible player is robbed. */
export const stealRandom: Handler<'stealRandom'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  if (s.phase.kind !== 'steal') return ruleError('WRONG_PHASE', 'There is nobody to steal from right now.');
  if (s.phase.source === 'knight') return KNIGHT_CHOOSES();
  const c = s.phase.candidates;
  takeRandomCard(s, ctx, a.player, c[ctx.rng.int(c.length)]!, true);
  s.phase = resumePhase(s);
};

export const steal: Handler<'steal'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  if (s.phase.kind !== 'steal') return ruleError('WRONG_PHASE', 'There is nobody to steal from right now.');
  if (!s.phase.candidates.includes(a.victim)) {
    return ruleError('NOT_A_STEAL_CANDIDATE', "You can't steal from that player.");
  }
  takeRandomCard(s, ctx, a.player, a.victim, false);
  s.phase = resumePhase(s);
};
