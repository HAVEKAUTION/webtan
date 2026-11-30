import { describe, expect, it } from 'vitest';
import { actorsFor, applyAction, eventFor, legalActions, viewFor, type GameState } from '../../src';
import { act, autoSetup, newGame, scenario } from '../helpers';

describe('RULES §13 viewFor redaction', () => {
  const s = scenario()
    .setupDone()
    .give(0, { ore: 2 })
    .give(1, { wool: 3 })
    .devCards(1, ['monopoly', 'victoryPoint'])
    .devCards(1, ['knight'], true)
    .build();

  it('a player sees their own hand and cards, only counts for others', () => {
    const v = viewFor(s, 0);
    expect(v.players[0]!.resources).toEqual(s.players[0]!.resources);
    expect(v.players[1]!.resources).toBeUndefined();
    expect(v.players[1]!.devCards).toBeUndefined();
    expect(v.players[1]!.newDevCards).toBeUndefined();
    expect(v.players[1]!.resourceCount).toBe(
      Object.values(s.players[1]!.resources).reduce((a, b) => a + b, 0),
    );
    expect(v.players[1]!.devCardCount).toBe(3);
    // hidden VP card is not in public points
    expect(v.players[1]!.publicPoints).toBe(2);
    expect(v.players[1]!.totalPoints).toBeUndefined();
    expect(viewFor(s, 1).players[1]!.totalPoints).toBe(3);
  });

  it('no RNG state and no deck order leak', () => {
    const json = JSON.stringify(viewFor(s, 2));
    expect(json).not.toContain('"rng"');
    expect(json).not.toContain('"devDeck"');
    expect(json).not.toContain('"monopoly"');
    expect(json).not.toContain('"victoryPoint"');
    expect(viewFor(s, 2).devDeckCount).toBe(s.devDeck.length);
  });

  it('spectators see no hands; game over reveals everything', () => {
    const v = viewFor(s, 'spectator');
    expect(v.players.every((p) => p.resources === undefined)).toBe(true);
    const over: GameState = { ...s, phase: { kind: 'gameOver' }, winner: 1 };
    expect(viewFor(over, 'spectator').players[1]!.devCards).toEqual(['monopoly', 'victoryPoint']);
  });

  it('eventFor hides stolen resources and bought cards from others', () => {
    const stolen = {
      type: 'CardStolen' as const,
      thief: 0,
      victim: 1,
      resource: 'ore' as const,
      random: false,
    };
    expect(eventFor(stolen, 0)).toEqual(stolen);
    expect(eventFor(stolen, 1)).toEqual(stolen);
    expect(eventFor(stolen, 2)).toMatchObject({ resource: null });
    expect(eventFor(stolen, 'spectator')).toMatchObject({ resource: null });
    const bought = { type: 'DevCardBought' as const, player: 3, card: 'knight' as const };
    expect(eventFor(bought, 3)).toEqual(bought);
    expect(eventFor(bought, 0)).toMatchObject({ card: null });
  });

  it('views do not alias state (mutating a view cannot change the game)', () => {
    const v = viewFor(s, 0);
    v.players[0]!.resources!.ore = 99;
    v.vertices[0] = { owner: 3, kind: 'city' };
    expect(s.players[0]!.resources.ore).not.toBe(99);
  });
});

describe('legalActions agrees with applyAction', () => {
  it('during setup: listed spots succeed, every other spot fails', () => {
    let s = newGame();
    while (s.phase.kind === 'setup') {
      const p = s.turn.active;
      const l = legalActions(s, p);
      if (s.phase.step === 'settlement') {
        const legal = new Set(l.settlementVertices);
        for (let v = 0; v < s.vertices.length; v++) {
          expect(applyAction(s, { type: 'buildSettlement', player: p, vertex: v }).ok).toBe(legal.has(v));
        }
        s = act(s, {
          type: 'buildSettlement',
          player: p,
          vertex: l.settlementVertices[l.settlementVertices.length >> 1]!,
        });
      } else {
        const legal = new Set(l.roadEdges);
        for (let e = 0; e < s.edges.length; e++) {
          expect(applyAction(s, { type: 'buildRoad', player: p, edge: e }).ok).toBe(legal.has(e));
        }
        s = act(s, { type: 'buildRoad', player: p, edge: l.roadEdges[0]! });
      }
    }
  });

  it('in Main with resources: listed roads/settlements/cities succeed, the rest fail', () => {
    const s = scenario()
      .setupDone()
      .give(0, { brick: 5, lumber: 5, wool: 5, grain: 5, ore: 5 })
      .turn(0)
      .build();
    const l = legalActions(s, 0);
    expect(l.roadEdges.length).toBeGreaterThan(0);
    expect(l.cityVertices).toHaveLength(2);
    for (let e = 0; e < s.edges.length; e++) {
      expect(applyAction(s, { type: 'buildRoad', player: 0, edge: e }).ok).toBe(l.roadEdges.includes(e));
    }
    for (let v = 0; v < s.vertices.length; v++) {
      expect(applyAction(s, { type: 'buildSettlement', player: 0, vertex: v }).ok).toBe(
        l.settlementVertices.includes(v),
      );
      expect(applyAction(s, { type: 'buildCity', player: 0, vertex: v }).ok).toBe(l.cityVertices.includes(v));
    }
    expect(l.canEndTurn).toBe(true);
    expect(l.canRoll).toBe(false);
    expect(l.canBuyDevCard).toBe(true);
    expect(l.canTrade).toBe(true);
  });

  it('flags for a non-active player are all off', () => {
    const s = autoSetup(newGame());
    const l = legalActions(s, 2);
    expect(l.mustAct).toBe(false);
    expect(l.canRoll || l.canEndTurn || l.canBuyDevCard || l.canTrade).toBe(false);
    expect(l.roadEdges.length + l.settlementVertices.length + l.cityVertices.length).toBe(0);
    expect(legalActions(s, 0)).toMatchObject({ mustAct: true, canRoll: true });
  });

  it('actorsFor: active player normally; everyone pending in a discard', () => {
    const s = autoSetup(newGame());
    expect(actorsFor(s)).toEqual([0]);
    const d: GameState = { ...s, phase: { kind: 'discard', pending: { 3: 4, 1: 5 } } };
    expect(actorsFor(d)).toEqual([1, 3]);
    expect(actorsFor({ ...s, phase: { kind: 'gameOver' } })).toEqual([]);
  });
});
