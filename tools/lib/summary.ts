import { RESOURCES, totalPoints, type GameState } from '@webtan/engine';

/** A short human-readable summary of a game state for the terminal. */
export function summarise(s: GameState): string {
  const lines: string[] = [];
  lines.push(`Actions applied: ${s.actionCount}`);
  lines.push(`Turn ${s.turn.number}, active player ${s.turn.active}, phase ${s.phase.kind}`);
  if (s.turn.dice) lines.push(`Last roll: ${s.turn.dice.join(' + ')} = ${s.turn.dice[0] + s.turn.dice[1]}`);
  if (s.winner !== null) lines.push(`Winner: player ${s.winner}`);
  lines.push(`Robber on hex ${s.robberHex ?? '(off board)'}`);
  lines.push(`Bank: ${RESOURCES.map((r) => `${r} ${s.bank[r]}`).join(', ')}  dev deck ${s.devDeck.length}`);
  lines.push(
    `Awards: longest road ${s.awards.longestRoad ?? '-'}, largest army ${s.awards.largestArmy ?? '-'}`,
  );
  for (const p of s.players) {
    const hand = RESOURCES.map((r) => `${r[0]!.toUpperCase()}${p.resources[r]}`).join(' ');
    lines.push(
      `  P${p.id}: ${totalPoints(s, p.id)} VP | ${hand} | dev ${p.devCards.length}+${p.newDevCards.length} new | knights ${p.knightsPlayed} | road ${p.longestRoad} | supply R${p.supply.roads} S${p.supply.settlements} C${p.supply.cities}`,
    );
  }
  return lines.join('\n');
}
