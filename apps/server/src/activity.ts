/**
 * "How many people are on right now, and how many near me?" (owner 2026-12-01: match by region and activity).
 * Each open app checks in every half minute with an anonymous random id and its region; nothing else is kept, and
 * only for two minutes. Regions are broad on purpose: they come from the device's time zone, not its location.
 */
export const REGIONS = ['oce', 'asia', 'eu', 'africa', 'na', 'sa'] as const;
export type Region = (typeof REGIONS)[number];
export const isRegion = (r: unknown): r is Region =>
  typeof r === 'string' && (REGIONS as readonly string[]).includes(r);

const FRESH_MS = 120_000;
const MAX_TRACKED = 50_000;

export class Activity {
  private seen = new Map<string, { region: Region; at: number }>();

  constructor(private now: () => number = Date.now) {}

  checkIn(visitor: string, region: Region) {
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(visitor)) return;
    if (this.seen.size >= MAX_TRACKED && !this.seen.has(visitor)) this.sweep();
    if (this.seen.size >= MAX_TRACKED) return;
    this.seen.set(visitor, { region, at: this.now() });
  }

  sweep() {
    const t = this.now();
    for (const [k, v] of this.seen) if (t - v.at > FRESH_MS) this.seen.delete(k);
  }

  counts(region: Region | null): { online: number; inRegion: number } {
    this.sweep();
    let inRegion = 0;
    for (const v of this.seen.values()) if (v.region === region) inRegion++;
    return { online: this.seen.size, inRegion };
  }
}
