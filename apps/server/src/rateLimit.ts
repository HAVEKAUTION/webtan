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
