/**
 * Anonymous play counts (owner 2026-12-05: "yes for anon play counts, this is important"). Each page sends at most
 * one of each: a visit ("session"), a visit that hit an error ("sessionError"), and each game started and finished.
 * The server keeps only totals per day, per event and per kind of client (Discord, phone, computer): no address,
 * no account, no name, no id of any kind. From them: games played, and the crash-free rate
 * (1 - sessionError / session). Read with `pnpm reports`.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { browserFamily } from './clientErrors';
import { PerKeyLimit } from './rateLimit';

export const COUNT_EVENTS = ['session', 'sessionError', 'gameStart', 'gameFinish'] as const;
export type CountEvent = (typeof COUNT_EVENTS)[number];
const isEvent = (x: unknown): x is CountEvent => (COUNT_EVENTS as readonly unknown[]).includes(x);

/** Discord, phone or computer: the only thing kept about who sent a count. */
export function clientKind(ua: string): 'discord' | 'phone' | 'computer' {
  const f = browserFamily(ua);
  if (f === 'discord') return 'discord';
  return /mobile/.test(f) || /Mobile|Android|iPhone|iPad/.test(ua) ? 'phone' : 'computer';
}

export class PlayCounts {
  constructor(
    private db: DatabaseSync,
    private now: () => number = Date.now,
  ) {
    db.exec(`CREATE TABLE IF NOT EXISTS play_counts (
      day TEXT NOT NULL, event TEXT NOT NULL, client TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (day, event, client))`);
  }

  add(event: CountEvent, client: string) {
    const day = new Date(this.now()).toISOString().slice(0, 10);
    this.db
      .prepare(
        'INSERT INTO play_counts (day, event, client, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, event, client) DO UPDATE SET n = n + 1',
      )
      .run(day, event, client);
  }

  /** Totals per day (newest first) for the last `days` days. */
  summary(days = 14): { day: string; event: string; client: string; n: number }[] {
    const from = new Date(this.now() - days * 86_400_000).toISOString().slice(0, 10);
    return this.db
      .prepare(
        'SELECT day, event, client, n FROM play_counts WHERE day >= ? ORDER BY day DESC, event, client',
      )
      .all(from) as { day: string; event: string; client: string; n: number }[];
  }
}

const limit = new PerKeyLimit(120, 60 * 60_000);

export async function handlePlayCount(
  req: IncomingMessage,
  res: ServerResponse,
  ip: string,
  counts: PlayCounts,
  body: () => Promise<unknown>,
): Promise<boolean> {
  if (req.method !== 'POST' || req.url !== '/api/count') return false;
  const done = (status: number) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end('{}');
  };
  if (!limit.take(ip)) return (done(429), true);
  const b = (await body().catch(() => null)) as { event?: unknown } | null;
  if (!isEvent(b?.event)) return (done(400), true);
  counts.add(b.event, clientKind(String(req.headers['user-agent'] ?? '')));
  done(200);
  return true;
}
