/**
 * Anonymous play counts (owner 2026-12-05; server: apps/server/src/playCounts.ts): a visit, a visit that hit an
 * error, and games started and finished. Only the event's name is sent; the server keeps daily totals and nothing
 * that identifies anyone. Each kind is sent once per page, games once each.
 */
import { apiBase } from './discord/discord';

type CountEvent = 'session' | 'sessionError' | 'gameStart' | 'gameFinish';
const sent = new Set<string>();

/** `key` makes a count once-only (per page); games pass their own key so each game counts once. */
export function count(event: CountEvent, key: string = event) {
  if (sent.has(key)) return;
  sent.add(key);
  try {
    void fetch(apiBase() + '/api/count', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ event }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // counting must never cause an error
  }
}
