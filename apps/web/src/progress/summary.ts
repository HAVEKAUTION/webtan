/**
 * The profile's richer picture (owner 2026-12-01: "making the profile slightly more detailed"). Pure, from the
 * stats already recorded (progress.ts) and the last few games; nothing new is stored.
 */
import type { Progress, RecentGame } from './progress';

/** A title that grows with your level. */
export function titleFor(level: number): string {
  if (level >= 17) return 'Island legend';
  if (level >= 12) return 'Governor';
  if (level >= 8) return 'Merchant';
  if (level >= 5) return 'Builder';
  if (level >= 3) return 'Settler';
  return 'Newcomer';
}

export interface ProfileSummary {
  winRate: number;
  avgPoints: number;
  /** Share of games finished 1st, 2nd, 3rd, 4th or lower (percent, sums to 100 when any game was played). */
  finishes: { label: string; count: number; pct: number }[];
  /** Newest first: placement of each recent game. */
  form: { placement: number; players: number }[];
  /** Best points in the remembered games. */
  bestRecent: number | null;
  /** Per finished game, one decimal. */
  perGame: { label: string; value: string }[];
  /** What you lean on, once there are 3 games to judge by. */
  style: string | null;
}

const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

export function summarise(p: Progress, recent: RecentGame[]): ProfileSummary {
  const s = p.stats;
  const n = s.played;
  const pl = s.placements;
  const fourthPlus = pl.slice(3).reduce((a, b) => a + b, 0);
  const counts: [string, number][] = [
    ['1st', pl[0] ?? 0],
    ['2nd', pl[1] ?? 0],
    ['3rd', pl[2] ?? 0],
    ['4th+', fourthPlus],
  ];
  const finishes = counts.map(([label, count]) => ({
    label,
    count,
    pct: n ? Math.round((100 * count) / n) : 0,
  }));
  const per = (v: number) => (n ? one(v / n) : '0.0');
  let style: string | null = null;
  if (n >= 3) {
    // each scaled by a typical game's amount, so the biggest lean wins
    const lean: [string, number][] = [
      ['Road builder', s.roads / n / 7],
      ['City planner', s.cities / n / 2],
      ['Card player', s.devCards / n / 2.5],
      ['Trader', s.trades / n / 3],
    ];
    style = lean.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  }
  return {
    winRate: n ? Math.round((100 * s.wins) / n) : 0,
    avgPoints: n ? Math.round((10 * s.pointsTotal) / n) / 10 : 0,
    finishes,
    form: recent.map((g) => ({ placement: g.placement, players: g.players })),
    bestRecent: recent.length ? Math.max(...recent.map((g) => g.points)) : null,
    perGame: [
      ['Roads', s.roads],
      ['Settlements', s.settlements],
      ['Cities', s.cities],
      ['Development cards', s.devCards],
      ['Knights played', s.knights],
      ['Trades', s.trades],
    ].map(([label, v]) => ({ label: label as string, value: per(v as number) })),
    style,
  };
}
