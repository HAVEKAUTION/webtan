/**
 * Token bucket per connection: `perSecond` messages a second on average, bursts up to `burst`. Over the limit the
 * message is dropped; a client that keeps flooding (many drops in a short time) is cut off.
 */
export class RateLimit {
  private tokens: number;
  private last: number;
  private drops: number[] = [];

  constructor(
    private perSecond: number,
    private burst: number,
    private now: () => number = Date.now,
  ) {
    this.tokens = burst;
    this.last = now();
  }

  take(): 'ok' | 'drop' | 'kick' {
    const t = this.now();
    this.tokens = Math.min(this.burst, this.tokens + ((t - this.last) / 1000) * this.perSecond);
    this.last = t;
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return 'ok';
    }
    this.drops = this.drops.filter((d) => t - d < 10_000);
    this.drops.push(t);
    return this.drops.length > 100 ? 'kick' : 'drop';
  }
}

/** At most `max` events per key in any `windowMs` (e.g. new tables per address per minute). */
export class PerKeyLimit {
  private hits = new Map<string, number[]>();
  constructor(
    private max: number,
    private windowMs: number,
    private now: () => number = Date.now,
  ) {}

  take(key: string): boolean {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((x) => t - x < this.windowMs);
    if (recent.length >= (key === DISCORD_SHARED ? this.max * SHARED_FACTOR : this.max)) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(t);
    this.hits.set(key, recent);
    // keep the map small: forget keys with nothing recent
    if (this.hits.size > 10_000)
      for (const [k, v] of this.hits) if (!v.some((x) => t - x < this.windowMs)) this.hits.delete(k);
    return true;
  }
}

/**
 * Players inside Discord reach us through Discord's proxy, which hides their address (Discord's docs) and runs on
 * Cloudflare Workers, so they all arrive from the same few addresses (D249). Limits counted per address would
 * then be shared by every Discord player at once. Such requests are counted per signed-in session instead, and
 * the ones without a session share one key, DISCORD_SHARED, with SHARED_FACTOR times the usual allowance.
 */
export const DISCORD_SHARED = 'discord-proxy';
export const SHARED_FACTOR = 100;
/** Where Cloudflare Workers' own requests come from (Discord's proxy is one). */
const WORKER_EGRESS = '2a06:98c0:3600::103';

type Headers = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function viaDiscordProxy(ip: string, headers: Headers): boolean {
  const host = (v: string) => {
    try {
      return new URL(v).hostname;
    } catch {
      return '';
    }
  };
  return (
    ip === WORKER_EGRESS ||
    one(headers['cf-worker']).endsWith('discordsays.com') ||
    host(one(headers.origin)).endsWith('.discordsays.com') ||
    host(one(headers.referer)).endsWith('.discordsays.com')
  );
}

/**
 * The key per-address limits count by: the address, or for Discord players their account (`accountId`: from a
 * session the caller has already checked, never a raw token, so made-up sessions can't buy fresh allowances).
 */
export function rateKey(ip: string, headers: Headers, accountId: () => string | null | undefined): string {
  if (!viaDiscordProxy(ip, headers)) return ip;
  const id = accountId();
  return id ? `discord:${id}` : DISCORD_SHARED;
}
