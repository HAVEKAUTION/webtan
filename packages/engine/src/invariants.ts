/**
 * Invariants (TESTING.md §2), checked after every action in fuzzing and dev builds.
 * Returns a list of human-readable violations (empty = healthy). Pure and side-effect free.
 */
import { LARGEST_ARMY_MIN, LONGEST_ROAD_MIN, longestRoadLength } from './rules/awards';
import { pointsToWin, totalPoints } from './rules/common';
import { stealCandidates } from './rules/robber';
import type { GameState } from './state';
import {
  bankPerResource,
  devDeckCounts,
  DEV_CARDS,
  PIECES,
  RESOURCES,
  totalCards,
  type PlayerId,
} from './types';
import { viewFor } from './view';

export function checkInvariants(s: GameState): string[] {
  const out: string[] = [];
  const topo = s.board.topology;
  const n = s.players.length;

  // Resources conserved and non-negative.
  const bankSize = bankPerResource(s.config.playerCount);
  const deckCounts = devDeckCounts(s.config.playerCount, s.config.devCardMix);
  for (const r of RESOURCES) {
    const sum = s.bank[r] + s.players.reduce((a, p) => a + p.resources[r], 0);
    if (sum !== bankSize) out.push(`${r}: bank + hands = ${sum}, expected ${bankSize}`);
    if (s.bank[r] < 0) out.push(`bank ${r} negative`);
    for (const p of s.players) if (p.resources[r] < 0) out.push(`P${p.id} ${r} negative`);
  }

  // Dev cards conserved per type.
  for (const c of DEV_CARDS) {
    const count =
      s.devDeck.filter((x) => x === c).length +
      s.players.reduce(
        (a, p) =>
          a +
          p.devCards.filter((x) => x === c).length +
          p.newDevCards.filter((x) => x === c).length +
          p.playedDevCards.filter((x) => x === c).length,
        0,
      );
    if (count !== deckCounts[c]) out.push(`dev card ${c}: ${count}, expected ${deckCounts[c]}`);
  }
  for (const p of s.players) {
    if (p.playedDevCards.includes('victoryPoint')) out.push(`P${p.id} has a played Victory Point card`);
    const k = p.playedDevCards.filter((x) => x === 'knight').length;
    if (k !== p.knightsPlayed) out.push(`P${p.id} knightsPlayed ${p.knightsPlayed} != played knights ${k}`);
  }

  // Pieces: placed + supply == totals.
  for (const p of s.players) {
    const roads = s.edges.filter((o) => o === p.id).length;
    const sett = s.vertices.filter((b) => b?.owner === p.id && b.kind === 'settlement').length;
    const cities = s.vertices.filter((b) => b?.owner === p.id && b.kind === 'city').length;
    if (roads + p.supply.roads !== PIECES.roads) out.push(`P${p.id} roads ${roads}+${p.supply.roads}`);
    if (sett + p.supply.settlements !== PIECES.settlements)
      out.push(`P${p.id} settlements ${sett}+${p.supply.settlements} != 5`);
    if (cities + p.supply.cities !== PIECES.cities) out.push(`P${p.id} cities ${cities}+${p.supply.cities}`);
    if (p.supply.roads < 0 || p.supply.settlements < 0 || p.supply.cities < 0)
      out.push(`P${p.id} negative supply`);
  }

  // Distance rule.
  s.vertices.forEach((b, v) => {
    if (b && topo.vertexNeighbors[v]!.some((w) => s.vertices[w]))
      out.push(`distance rule broken at vertex ${v}`);
  });

  // Every road belongs to a road component that touches one of its owner's buildings.
  for (let pid = 0; pid < n; pid++) {
    const mine = new Set(s.edges.flatMap((o, e) => (o === pid ? [e] : [])));
    const seen = new Set<number>();
    const stack: number[] = [];
    const visit = (e: number) => {
      if (mine.has(e) && !seen.has(e)) {
        seen.add(e);
        stack.push(e);
      }
    };
    s.vertices.forEach((b, v) => {
      if (b?.owner === pid) topo.vertexEdges[v]!.forEach(visit);
    });
    while (stack.length) {
      const e = stack.pop()!;
      for (const v of topo.edgeVertices[e]!) topo.vertexEdges[v]!.forEach(visit);
    }
    if (seen.size !== mine.size)
      out.push(`P${pid} has ${mine.size - seen.size} road(s) not connected to a building`);
  }

  // Robber.
  if (s.robberHex !== null && (s.robberHex < 0 || s.robberHex >= s.board.hexes.length))
    out.push('robber off the board');
  if (s.diceDeck) {
    if (
      new Set(s.diceDeck).size !== s.diceDeck.length ||
      s.diceDeck.some((c) => !Number.isInteger(c) || c < 0 || c > 35)
    )
      out.push('balanced dice deck is corrupt');
  }
  const ro = s.robberOwner ?? null;
  if (ro !== null && (ro < 0 || ro >= s.players.length)) out.push('robber owned by nobody at the table');

  // Awards and cached lengths.
  for (const p of s.players) {
    const len = longestRoadLength(s, p.id);
    if (len !== p.longestRoad) out.push(`P${p.id} cached longest road ${p.longestRoad} != ${len}`);
  }
  const lr = s.awards.longestRoad;
  if (lr !== null) {
    const len = s.players[lr]!.longestRoad;
    if (len < LONGEST_ROAD_MIN) out.push(`longest road holder P${lr} has only ${len}`);
    if (s.players.some((p) => p.longestRoad > len)) out.push(`someone beats longest road holder P${lr}`);
  } else {
    const max = Math.max(...s.players.map((p) => p.longestRoad));
    const leaders = s.players.filter((p) => p.longestRoad === max);
    // Nobody holds it: either nobody ≥ 5 or a tie at the top.
    if (max >= LONGEST_ROAD_MIN && leaders.length === 1)
      out.push(`P${leaders[0]!.id} should hold longest road`);
  }
  const la = s.awards.largestArmy;
  if (la !== null) {
    const k = s.players[la]!.knightsPlayed;
    if (k < LARGEST_ARMY_MIN) out.push(`largest army holder P${la} has only ${k} knights`);
    if (s.players.some((p) => p.knightsPlayed > k)) out.push(`someone beats largest army holder P${la}`);
  } else if (s.players.some((p) => p.knightsPlayed >= LARGEST_ARMY_MIN)) {
    out.push('someone has ≥ 3 knights but nobody holds largest army');
  }

  // Phase consistency.
  const ph = s.phase;
  if (!s.turnOrder.includes(s.turn.active)) out.push('active player not in turn order');
  if (s.tradeOffer && ph.kind !== 'main') out.push(`trade offer open in phase ${ph.kind}`);
  if (ph.kind === 'discard') {
    const ids = Object.keys(ph.pending).map(Number);
    if (ids.length === 0) out.push('discard phase with nobody pending');
    for (const id of ids) {
      const hand = totalCards(s.players[id]!.resources);
      if (hand <= s.config.discardLimit) out.push(`P${id} pending discard with only ${hand} cards`);
      if (ph.pending[id] !== Math.floor(hand / 2))
        out.push(`P${id} must discard ${ph.pending[id]}, expected ${Math.floor(hand / 2)}`);
    }
  }
  if (ph.kind === 'steal') {
    const expected = s.robberHex === null ? [] : stealCandidates(s, s.turn.active, s.robberHex);
    if (JSON.stringify(expected) !== JSON.stringify(ph.candidates)) out.push('steal candidates out of date');
    if (ph.candidates.length === 0) out.push('steal phase with no candidates');
  }
  const needsRoll =
    ph.kind === 'main' || ph.kind === 'discard' || (ph.kind === 'moveRobber' && ph.source === 'seven');
  if (needsRoll && !s.turn.rolled) out.push(`phase ${ph.kind} before rolling`);
  if (ph.kind === 'preRoll' && s.turn.rolled) out.push('preRoll after rolling');
  if (ph.kind === 'specialBuild') {
    // RULES §4.4: only with the rule on and 5-6 players, after a rolled turn, never the ender building
    if (!s.config.specialBuild || s.players.length < 5) out.push('special building phase without the rule');
    if (s.turn.active === ph.ender)
      out.push('the player who ended the turn is building in the special phase');
    if (!s.turn.rolled) out.push('special building phase after an unrolled turn');
  }
  if ((ph.kind === 'gameOver') !== (s.winner !== null)) out.push('winner and gameOver disagree');
  if (s.winner !== null && s.endReason !== 'stalemate' && totalPoints(s, s.winner) < pointsToWin(s, s.winner))
    out.push('winner lacks points');
  if (
    ph.kind !== 'gameOver' &&
    ph.kind !== 'setup' &&
    ph.kind !== 'bidding' &&
    ph.kind !== 'specialBuild' && // §4.4: they win at the start of their own turn
    totalPoints(s, s.turn.active) >= pointsToWin(s, s.turn.active)
  ) {
    out.push(`active P${s.turn.active} has enough points but the game is not over`);
  }

  // Views never leak another player's exact hand or dev cards.
  if (ph.kind !== 'gameOver') {
    for (let viewer: PlayerId = 0; viewer < n; viewer++) {
      const v = viewFor(s, viewer);
      for (const pl of v.players) {
        if (pl.id !== viewer && (pl.resources || pl.devCards || pl.newDevCards))
          out.push(`view of P${viewer} leaks P${pl.id}`);
      }
      if ('rng' in v || 'devDeck' in v || 'diceDeck' in v) out.push(`view of P${viewer} leaks rng/deck`);
    }
  }
  return out;
}
