/** createGame(config, map, seed) → initial GameState (setup phase, RULES §3). */
import { hexKey } from './geometry/hex';
import { buildTopology } from './geometry/topology';
import type { ResolvedMapDef } from './maps/types';
import { validateMap } from './maps/validate';
import { Rng, seedRng } from './rng';
import {
  DEFAULT_CONFIG,
  type Board,
  type GameConfig,
  type GameState,
  type PlayerState,
  type Port,
} from './state';
import {
  MAX_PLAYERS,
  bankPerResource,
  devDeckCounts,
  OWN_DECK_MAX_PER_KIND,
  OWN_DECK_MAX_TOTAL,
  DEV_CARDS,
  PIECES,
  TERRAIN_RESOURCE,
  emptyCounts,
  type DevCard,
  type PortType,
  type ResourceCounts,
} from './types';
import { ENGINE_VERSION } from './version';

export function buildBoard(map: ResolvedMapDef): Board {
  const v = validateMap(map);
  if (!v.ok) throw new Error(`Invalid map: ${v.errors.join('; ')}`);
  const topology = buildTopology(map.hexes.map((h) => ({ q: h.q, r: h.r })));
  const hexes = map.hexes.map((h) => ({
    terrain: h.terrain,
    number: h.number ?? null,
    resource: TERRAIN_RESOURCE[h.terrain],
  }));
  const idByKey = new Map(map.hexes.map((h, i) => [hexKey(h), i]));
  const vertexPort: (PortType | null)[] = Array(topology.vertexCount).fill(null);
  const ports: Port[] = map.ports.map((p) => {
    const edge = topology.hexEdges[idByKey.get(hexKey(p))!]![p.dir]!;
    const vertices = topology.edgeVertices[edge]!;
    for (const vx of vertices) vertexPort[vx] = p.type;
    return { edge, type: p.type, vertices };
  });
  return { map, topology, hexes, ports, vertexPort };
}

export function normaliseConfig(config: Partial<GameConfig>): GameConfig {
  const c = { ...DEFAULT_CONFIG, ...config };
  if (!Number.isInteger(c.playerCount) || c.playerCount < 2 || c.playerCount > MAX_PLAYERS) {
    throw new Error(`playerCount must be 2–${MAX_PLAYERS} (got ${c.playerCount})`);
  }
  if (!Number.isInteger(c.victoryPoints) || c.victoryPoints < 3) throw new Error('victoryPoints must be ≥ 3');
  if (!Number.isInteger(c.discardLimit) || c.discardLimit < 1) throw new Error('discardLimit must be ≥ 1');
  if (c.robberSteal !== 'choose' && c.robberSteal !== 'random')
    throw new Error("robberSteal must be 'choose' or 'random'");
  if (c.dice !== 'random' && c.dice !== 'balanced') throw new Error("dice must be 'random' or 'balanced'");
  if (typeof c.robberToll !== 'boolean') throw new Error('robberToll must be true or false');
  if (typeof c.friendlyRobber !== 'boolean') throw new Error('friendlyRobber must be true or false');
  if (typeof c.pairedExtremes !== 'boolean') throw new Error('pairedExtremes must be true or false');
  if (c.startingResources !== 'second' && c.startingResources !== 'both')
    throw new Error("startingResources must be 'second' or 'both'");
  if (typeof c.seatBidding !== 'boolean') throw new Error('seatBidding must be true or false');
  if (c.specialBuild !== undefined && typeof c.specialBuild !== 'boolean')
    throw new Error('specialBuild must be true or false');
  // RULES §3.5: seat bidding is for the duel only
  if (c.playerCount !== 2) c.seatBidding = false;
  if (c.devCardMix !== null) {
    const d = c.devCardMix;
    if (
      typeof d !== 'object' ||
      DEV_CARDS.some((k) => !Number.isInteger(d[k]) || d[k] < 0 || d[k] > OWN_DECK_MAX_PER_KIND)
    )
      throw new Error(`devCardMix needs 0-${OWN_DECK_MAX_PER_KIND} of each card`);
    if (DEV_CARDS.reduce((a, k) => a + d[k], 0) > OWN_DECK_MAX_TOTAL)
      throw new Error(`devCardMix holds at most ${OWN_DECK_MAX_TOTAL} cards`);
    c.devCardMix = Object.fromEntries(DEV_CARDS.map((k) => [k, d[k]])) as Record<DevCard, number>;
  }
  return c;
}

function newPlayer(id: number): PlayerState {
  return {
    id,
    resources: emptyCounts(),
    devCards: [],
    newDevCards: [],
    playedDevCards: [],
    knightsPlayed: 0,
    supply: { roads: PIECES.roads, settlements: PIECES.settlements, cities: PIECES.cities },
    longestRoad: 0,
  };
}

export function createGame(config: Partial<GameConfig>, map: ResolvedMapDef, seed: string): GameState {
  const cfg = normaliseConfig(config);
  const board = buildBoard(map);
  const rng = new Rng(seedRng(seed));

  const ids = Array.from({ length: cfg.playerCount }, (_, i) => i);
  const turnOrder = cfg.randomSeatOrder ? rng.shuffle(ids) : ids;
  const counts = devDeckCounts(cfg.playerCount, cfg.devCardMix);
  const deck: DevCard[] = DEV_CARDS.flatMap((c) => Array<DevCard>(counts[c]).fill(c));
  const devDeck = rng.shuffle(deck);

  // RULES §3.4: robber on the map's chosen hex, else the first desert, else off-board.
  const start = map.robber;
  const robberIdx = start
    ? map.hexes.findIndex((h) => h.q === start.q && h.r === start.r)
    : board.hexes.findIndex((h) => h.terrain === 'desert');
  const robberHex = robberIdx >= 0 ? robberIdx : null;

  const bankSize = bankPerResource(cfg.playerCount);
  const bank: ResourceCounts = {
    lumber: bankSize,
    brick: bankSize,
    wool: bankSize,
    grain: bankSize,
    ore: bankSize,
  };

  return {
    engineVersion: ENGINE_VERSION,
    config: cfg,
    board,
    turnOrder,
    robberHex,
    robberOwner: null,
    vertices: Array(board.topology.vertexCount).fill(null),
    edges: Array(board.topology.edgeCount).fill(null),
    players: ids.map(newPlayer),
    bank,
    devDeck,
    // RULES §3.5 (D221): a bidding duel decides the first seat before setup
    phase: cfg.seatBidding ? { kind: 'bidding', bids: {} } : { kind: 'setup', round: 1, step: 'settlement' },
    turn: { number: 0, active: turnOrder[0]!, rolled: false, devCardPlayed: false, dice: null },
    awards: { longestRoad: null, largestArmy: null },
    tradeOffer: null,
    rng: rng.state,
    winner: null,
    stats: { rolls: Array(13).fill(0), rollsBy: ids.map(() => Array(13).fill(0)) },
    actionCount: 0,
  };
}
