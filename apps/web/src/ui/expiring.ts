/**
 * Short-lived things on screen (flying cards): each batch removes itself after its time, whatever happens next.
 * Owner 2026-12-03: a faint card stayed in the middle of the screen. The removal timer lived in a React effect's
 * cleanup, so the next game event (bots act fast) cancelled it and the card was never taken away. Here only
 * `dispose` (the component going away) cancels timers.
 */
export class Expiring<T extends { id: string }> {
  items: T[] = [];
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(private onChange: (items: T[]) => void) {}

  /** Show `batch` now; take it away after `ms`. A delayed start: pass `afterMs`. */
  add(batch: T[] | (() => T[]), ms: number, afterMs = 0) {
    const start = () => {
      const items = typeof batch === 'function' ? batch() : batch;
      if (!items.length) return;
      const ids = new Set(items.map((i) => i.id));
      this.set([...this.items, ...items]);
      this.later(() => this.set(this.items.filter((x) => !ids.has(x.id))), ms);
    };
    if (afterMs > 0) this.later(start, afterMs);
    else start();
  }

  dispose() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
  }

  private later(fn: () => void, ms: number) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  private set(items: T[]) {
    this.items = items;
    this.onChange(items);
  }
}
