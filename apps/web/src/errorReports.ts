/**
 * Sends crashes on this screen to our server (D168), so they're seen before anyone has to report them: the error
 * text, where, and the app version. No name, no account. At most a few per page, each different error once.
 */
import { apiBase } from './discord/discord';
import { count as countPlay } from './playCounts';

const sent = new Set<string>();
let count = 0;

export function reportError(e: unknown, where: string) {
  const err = e instanceof Error ? e : new Error(String(e));
  const key = `${where}:${err.message}`;
  if (sent.has(key) || count >= 5) return;
  sent.add(key);
  count++;
  countPlay('sessionError'); // for the crash-free rate
  try {
    void fetch(apiBase() + '/api/client-error', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: err.message,
        stack: err.stack ?? '',
        where,
        version: import.meta.env.VITE_APP_VERSION ?? import.meta.env.MODE,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // reporting must never cause a second error
  }
}

/** Catch anything that escapes the app: uncaught errors and promise rejections. */
export function installErrorReports() {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (ev) => reportError(ev.error ?? ev.message, 'window'));
  window.addEventListener('unhandledrejection', (ev) => reportError(ev.reason, 'promise'));
}
