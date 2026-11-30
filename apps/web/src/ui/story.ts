/**
 * The story of a finished game (owner's "soul" pass: the final screen tells what happened), worked out from the
 * full event list of the replayed log. Pure: a handful of short, plain sentences, the most interesting first.
 */
import { totalCards, type GameEvent } from '@webtan/engine';
import { RESOURCE_NAME } from './theme';

export function gameStory(events: GameEvent[], names: (p: number) => string): string[] {
  const rolls = new Map<number, number>();
  let turns = 0;
  const produced = new Map<number, number>();
  const robbed = new Map<number, number>();
  const pair = new Map<string, number>();
  let biggestTrade: { cards: number; a: number; b: number } | null = null;
  let bankTrades = 0;
  let roadSwaps = 0;
  let monopoly: { p: number; total: number; r: string } | null = null;
  let discarded = 0;

  for (const e of events) {
    switch (e.type) {
      case 'TurnStarted':
        turns = Math.max(turns, e.turn);
        break;
      case 'DiceRolled':
        rolls.set(e.total, (rolls.get(e.total) ?? 0) + 1);
        break;
      case 'ResourcesProduced':
        produced.set(e.player, (produced.get(e.player) ?? 0) + totalCards(e.resources));
        break;
      case 'CardStolen':
        robbed.set(e.victim, (robbed.get(e.victim) ?? 0) + 1);
        pair.set(`${e.thief}>${e.victim}`, (pair.get(`${e.thief}>${e.victim}`) ?? 0) + 1);
        break;
      case 'TradeCompleted': {
        const cards = totalCards(e.give) + totalCards(e.get);
        if (!biggestTrade || cards > biggestTrade.cards) biggestTrade = { cards, a: e.from, b: e.with };
        break;
      }
      case 'BankTraded':
        bankTrades++;
        break;
      case 'AwardChanged':
        if (e.award === 'longestRoad' && e.from !== null && e.to !== null) roadSwaps++;
        break;
      case 'MonopolyTaken':
        if (!monopoly || e.total > monopoly.total)
          monopoly = { p: e.player, total: e.total, r: RESOURCE_NAME[e.resource] };
        break;
      case 'Discarded':
        discarded += totalCards(e.resources);
        break;
      default:
        break;
    }
  }

  const lines: string[] = [];
  const top = <K>(m: Map<K, number>) => [...m].sort((x, y) => y[1] - x[1])[0];

  const totalRolls = [...rolls.values()].reduce((a, b) => a + b, 0);
  if (totalRolls) {
    const [n, c] = top(rolls)!;
    lines.push(`${turns} turns, ${totalRolls} rolls. The dice loved ${n}: it came up ${c} times.`);
    const sevens = rolls.get(7) ?? 0;
    if (sevens)
      lines.push(
        `${sevens} sevens woke the robber${discarded ? `, and ${discarded} cards were thrown away` : ''}.`,
      );
  }
  const p = top(produced);
  if (p) lines.push(`${names(p[0])} harvested the most: ${p[1]} cards from the land.`);
  const v = top(robbed);
  if (v && v[1] > 1) {
    const [who, n] = v;
    // the thief who robbed this player most
    const worst = top(new Map([...pair].filter(([k]) => k.endsWith(`>${who}`))))!;
    const [thief] = worst[0].split('>').map(Number) as [number, number];
    lines.push(
      `${names(who)} was robbed ${n} times${worst[1] > 1 ? `, ${worst[1]} of them by ${names(thief)}` : ''}.`,
    );
  }
  if (monopoly)
    lines.push(
      `${names(monopoly.p)} cornered the market: a Monopoly on ${monopoly.r} took ${monopoly.total} cards.`,
    );
  if (biggestTrade && biggestTrade.cards >= 3)
    lines.push(
      `Biggest deal: ${names(biggestTrade.a)} and ${names(biggestTrade.b)} swapped ${biggestTrade.cards} cards.`,
    );
  if (roadSwaps) lines.push(`Longest Road changed hands ${roadSwaps} time${roadSwaps > 1 ? 's' : ''}.`);
  if (bankTrades >= 5) lines.push(`The bank was busy: ${bankTrades} trades with the harbours and the bank.`);
  return lines.slice(0, 6);
}
