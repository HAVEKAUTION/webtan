/**
 * Every bot's part in the special building phase (RULES §4.4, D267): build what helps the plan, then Done. No
 * trades or cards are allowed here, so the normal main-phase logic (which trades and plays cards) is not used.
 */
import type { Action } from '../actions';
import { me, vertexScore, type Bot } from './common';
import { best, chooseGoal, reachableSpots, roadScore } from './plan';

export const specialBuildMove: Bot = (view, legal, rng): Action => {
  const p = me(view);
  if (legal.cityVertices.length)
    return {
      type: 'buildCity',
      player: p,
      vertex: best(legal.cityVertices, (v) => vertexScore(view, v), rng)!,
    };
  if (legal.settlementVertices.length) {
    const vertex = best(legal.settlementVertices, (v) => vertexScore(view, v), rng)!;
    return { type: 'buildSettlement', player: p, vertex };
  }
  const goal = chooseGoal(view, p);
  if (
    legal.roadEdges.length &&
    (goal === 'road' || (goal === 'settlement' && reachableSpots(view, p).length === 0))
  )
    return { type: 'buildRoad', player: p, edge: best(legal.roadEdges, (e) => roadScore(view, e), rng)! };
  if (legal.canBuyDevCard && goal === 'devCard') return { type: 'buyDevCard', player: p };
  return { type: 'endTurn', player: p };
};
