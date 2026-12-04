/**
 * Structural validation of untrusted actions (from logs, the UI, or a network later). Returns a normalised
 * copy (resource counts filled to all five keys) or an INVALID_ACTION error. Rule checks happen in handlers.
 */
import { ACTION_TYPES, type Action } from './actions';
import { ruleError, type RuleError } from './errors';
import type { GameState } from './state';
import { emptyCounts, isResource, type ResourceCounts } from './types';
import { MAX_SEAT_BID } from './rules/bidding';

const bad = (why: string) => ruleError('INVALID_ACTION', `Malformed action: ${why}.`);

function isIndex(x: unknown, n: number): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < n;
}

function parseCounts(x: unknown): ResourceCounts | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null;
  const out = emptyCounts();
  for (const [k, v] of Object.entries(x)) {
    if (!isResource(k)) return null;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 1000) return null;
    out[k] = v;
  }
  return out;
}

export function normaliseAction(s: GameState, raw: unknown): Action | RuleError {
  if (typeof raw !== 'object' || raw === null) return bad('not an object');
  const a = raw as Record<string, unknown>;
  if (typeof a.type !== 'string' || !(ACTION_TYPES as readonly string[]).includes(a.type)) {
    return bad('unknown type');
  }
  const nPlayers = s.players.length;
  if (!isIndex(a.player, nPlayers)) return bad('player');
  const player = a.player;
  const topo = s.board.topology;

  switch (a.type) {
    case 'buildSettlement':
    case 'buildCity':
      if (!isIndex(a.vertex, topo.vertexCount)) return bad('vertex');
      return { type: a.type, player, vertex: a.vertex };
    case 'buildRoad':
      if (!isIndex(a.edge, topo.edgeCount)) return bad('edge');
      return { type: 'buildRoad', player, edge: a.edge };
    case 'moveRobber':
      if (!isIndex(a.hex, topo.hexCount)) return bad('hex');
      return { type: 'moveRobber', player, hex: a.hex };
    case 'steal':
      if (!isIndex(a.victim, nPlayers)) return bad('victim');
      return { type: 'steal', player, victim: a.victim };
    case 'discard': {
      const resources = parseCounts(a.resources);
      if (!resources) return bad('resources');
      return { type: 'discard', player, resources };
    }
    case 'bankTrade':
      if (!isResource(a.give) || !isResource(a.get)) return bad('resource');
      return { type: 'bankTrade', player, give: a.give, get: a.get };
    case 'playYearOfPlenty':
      if (!Array.isArray(a.resources) || a.resources.length > 2 || !a.resources.every(isResource)) {
        return bad('resources');
      }
      return { type: 'playYearOfPlenty', player, resources: a.resources.slice() };
    case 'playMonopoly':
      if (!isResource(a.resource)) return bad('resource');
      return { type: 'playMonopoly', player, resource: a.resource };
    case 'counterTrade': {
      const give = parseCounts(a.give);
      const get = parseCounts(a.get);
      if (!give || !get) return bad('trade counts');
      return { type: 'counterTrade', player, give, get };
    }
    case 'acceptCounter':
      if (!isIndex(a.with, nPlayers)) return bad('with');
      return { type: 'acceptCounter', player, with: a.with };
    case 'proposeTrade': {
      const give = parseCounts(a.give);
      const get = parseCounts(a.get);
      if (!give || !get) return bad('trade counts');
      if (!Array.isArray(a.to) || !a.to.every((p) => isIndex(p, nPlayers))) return bad('to');
      if (
        a.getAny !== undefined &&
        !(Number.isInteger(a.getAny) && (a.getAny as number) >= 1 && (a.getAny as number) <= 4)
      )
        return bad('getAny');
      return {
        type: 'proposeTrade',
        player,
        give,
        get,
        to: (a.to as number[]).slice(),
        ...(a.getAny !== undefined ? { getAny: a.getAny as number } : {}),
      };
    }
    case 'respondTrade':
      if (typeof a.accept !== 'boolean') return bad('accept');
      return { type: 'respondTrade', player, accept: a.accept };
    case 'bidSeat':
      if (!isIndex(a.points, MAX_SEAT_BID + 1)) return bad('points');
      return { type: 'bidSeat', player, points: a.points };
    case 'confirmTrade':
      if (!isIndex(a.with, nPlayers)) return bad('with');
      return { type: 'confirmTrade', player, with: a.with };
    case 'buyDevCard':
    case 'rollDice':
    case 'randomRobber':
    case 'stealRandom':
    case 'endTurn':
    case 'playKnight':
    case 'playRoadBuilding':
    case 'cancelTrade':
      return { type: a.type, player };
  }
  return bad('unknown type');
}
