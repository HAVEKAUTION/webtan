/**
 * End-of-game stats (D225; audience research: players love the numbers behind a game and share them). Worked out
 * from the finished game's full event list, like the story: per player, and a few highlights ("Best harvest:
 * Ana, 41 cards from the dice").
 */
import { totalCards, type GameEvent } from '@webtan/engine';

export interface PlayerStats {
  fromDice: number;
  robbedOf: number;
  stole: number;
  discarded: number;
  trades: number;
  bankTrades: number;
  cardsPlayed: number;
  built: number;
  sevens: number;
}

export interface Highlight {
  title: string;
  players: number[];
  value: number;
  /** "41 cards from the dice" */
  text: string;
}

const empty = (): PlayerStats => ({
  fromDice: 0,
  robbedOf: 0,
  stole: 0,
  discarded: 0,
  trades: 0,
  bankTrades: 0,
  cardsPlayed: 0,
  built: 0,
  sevens: 0,
});

export function gameStats(events: readonly GameEvent[], players: number): PlayerStats[] {
  const s = Array.from({ length: players }, empty);
  const at = (p: number) => s[p] ?? (s[p] = empty());
  for (const e of events) {
    switch (e.type) {
      case 'ResourcesProduced':
        at(e.player).fromDice += totalCards(e.resources);
        break;
      case 'CardStolen':
        at(e.victim).robbedOf++;
        at(e.thief).stole++;
        break;
      case 'Discarded':
        at(e.player).discarded += totalCards(e.resources);
        break;
      case 'TradeCompleted':
        at(e.from).trades++;
        at(e.with).trades++;
        break;
      case 'BankTraded':
        at(e.player).bankTrades++;
        break;
      case 'DevCardPlayed':
        at(e.player).cardsPlayed++;
        break;
      case 'SettlementBuilt':
      case 'RoadBuilt':
      case 'CityBuilt':
        at(e.player).built++;
        break;
      case 'DiceRolled':
        if (e.total === 7) at(e.player).sevens++;
        break;
      default:
        break;
    }
  }
  return s;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const HIGHLIGHTS: { title: string; key: keyof PlayerStats; text: (n: number) => string }[] = [
  { title: 'Best harvest', key: 'fromDice', text: (n) => `${plural(n, 'card', 'cards')} from the dice` },
  { title: 'Master builder', key: 'built', text: (n) => `${plural(n, 'piece', 'pieces')} built` },
  { title: 'Trader', key: 'trades', text: (n) => `${plural(n, 'trade', 'trades')} with players` },
  { title: 'Thief', key: 'stole', text: (n) => `${plural(n, 'card', 'cards')} stolen` },
  { title: 'Robbed most', key: 'robbedOf', text: (n) => `lost ${plural(n, 'card', 'cards')} to the robber` },
  { title: 'Hit by 7s', key: 'discarded', text: (n) => `${plural(n, 'card', 'cards')} discarded` },
];

/** The highlights worth showing: the top player (or players, on a tie) for each, when anyone scored at all. */
export function highlights(stats: readonly PlayerStats[]): Highlight[] {
  const out: Highlight[] = [];
  for (const h of HIGHLIGHTS) {
    const top = Math.max(0, ...stats.map((p) => p[h.key]));
    if (top === 0) continue;
    const players = stats.flatMap((p, i) => (p[h.key] === top ? [i] : []));
    if (players.length === stats.length && stats.length > 1) continue; // everyone tied: says nothing
    out.push({ title: h.title, players, value: top, text: h.text(top) });
  }
  return out;
}
