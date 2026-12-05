/**
 * Anonymous play counts (owner 2026-12-05; server: apps/server/src/playCounts.ts): a visit, a visit that hit an
 * error, and games started and finished. Only the event's name is sent; the server keeps daily totals and nothing
 * that identifies anyone. Each kind is sent once per page, games once each.
 */
import { apiBase } from './discord/discord';

type CountEvent =
  | 'session'
  | 'sessionError'
  | 'gameStart'
  | 'gameFinish'
  // coming back (comeback.ts, D273): filed under the player's first day
  | 'newPlayer'
  | 'firstGame'
  | 'firstFinish'
  | 'secondGame'
  | 'back1'
  | 'back7'
  | 'back30';
const sent = new Set<string>();

/**
 * `key` makes a count once-only (per page); games pass their own key so each game counts once. `day`: the
 * coming-back events are filed under the player's first day (comeback.ts), not today.
 */
export function count(event: CountEvent, key: string = event, day?: string) {
  if (sent.has(key)) return false;
  sent.add(key);
  try {
    void fetch(apiBase() + '/api/count', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(day ? { event, day } : { event }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // counting must never cause an error
  }
  return true;
}
