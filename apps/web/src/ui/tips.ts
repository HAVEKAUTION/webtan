/**
 * Beginner tips (UX.md "Beginner mode"): one short, plain sentence about what is possible right now and why.
 * Hints, never autopilot: tips say what you *can* do, never which choice is best. Pure, so it is tested.
 */
import {
  COSTS,
  RESOURCES,
  totalCards,
  type LegalSummary,
  type PlayerView,
  type ResourceCounts,
} from '@webtan/engine';
import { RESOURCE_NAME } from './theme';

/** What's missing for a cost, as words: "1 Brick and 1 Wool". Empty when affordable. */
export function missingText(hand: ResourceCounts, cost: Partial<ResourceCounts>): string {
  const parts = RESOURCES.filter((r) => (cost[r] ?? 0) > hand[r]).map(
    (r) => `${(cost[r] ?? 0) - hand[r]} ${RESOURCE_NAME[r]}`,
  );
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export function beginnerTip(
  view: PlayerView,
  legal: LegalSummary | null,
  seat: number | null,
): string | null {
  if (!legal || seat === null || view.winner !== null) return null;
  const ph = view.phase;
  const hand = view.players[seat]!.resources;
  if (!hand) return null;

  if (legal.discardCount > 0)
    return `A 7 was rolled and you hold more than ${view.config.discardLimit} cards: choose ${legal.discardCount} to give back.`;
  if (legal.canRespondToTrade)
    return 'Someone offers you a trade. Accept, decline, or suggest a different deal.';
  if (!legal.mustAct || view.turn.active !== seat) return null;

  const crosses = legal.blockedVertices.length
    ? ' Crossed-out corners are right next to a settlement, so nobody may build there.'
    : '';
  if (ph.kind === 'setup')
    return ph.step === 'settlement'
      ? `Place a settlement on a highlighted corner. More dots under a number means it rolls more often.${crosses}`
      : 'Place a road touching the settlement you just built.';
  if (ph.kind === 'moveRobber')
    return 'Move the robber to another tile: it stops that tile producing, and you may steal a card from someone there.';
  if (ph.kind === 'steal') return 'Pick whose card to steal. You get one at random from their hand.';
  if (ph.kind === 'roadBuilding') return 'Road Building: place your free roads.';
  if (ph.kind === 'specialBuild')
    return 'With 5 or 6 players, everyone else may build between turns, one at a time. No trading or cards now: build what you can afford, then press Done.';
  if (legal.canRoll)
    return legal.playable.knight
      ? 'Roll the dice. You could play your Knight first to move the robber off your tiles.'
      : 'Roll the dice: every tile showing the total pays the buildings around it.';

  if (ph.kind === 'main') {
    if (view.tradeOffer)
      return 'Waiting for answers to your offer. You can take any counter-offer, or cancel.';
    if (legal.cityVertices.length) return 'You can afford a city: it doubles what that corner collects.';
    if (legal.settlementVertices.length)
      return `You can build a settlement on a highlighted corner.${crosses}`;
    const port2 = RESOURCES.find((r) => legal.tradeRates[r] === 2 && hand[r] >= 2);
    if (port2)
      return `Your harbour trades 2 ${RESOURCE_NAME[port2]} for any 1 card: open the bank to use it.`;
    if (legal.canTrade) return 'You have enough of one resource to trade with the bank (open the bank).';
    const need = missingText(hand, COSTS.settlement);
    if (need && totalCards(hand) > 0)
      return `A settlement needs ${need} more. Try offering a trade to the table.`;
    if (legal.canEndTurn) return 'Nothing more to build? End your turn.';
  }
  return null;
}
