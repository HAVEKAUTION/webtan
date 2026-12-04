/**
 * /link (D243): a player signed in with a passkey asks the game for a short code (Profile > Account), then types
 * `/link CODE` in the Webtan Discord server; the bot joins that Discord user to their Webtan account, so the server
 * roles their rewards earn follow, and playing inside Discord uses the same account. Codes last ten minutes and
 * work once; they live only in memory.
 */
import { randomInt } from 'node:crypto';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I
export const LINK_CODE_MINUTES = 10;

export class LinkCodes {
  private codes = new Map<string, { accountId: string; expires: number }>();
  constructor(private now: () => number = Date.now) {}

  issue(accountId: string): string {
    const t = this.now();
    for (const [c, v] of this.codes) if (v.expires <= t || v.accountId === accountId) this.codes.delete(c);
    let code: string;
    do code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    while (this.codes.has(code));
    this.codes.set(code, { accountId, expires: t + LINK_CODE_MINUTES * 60_000 });
    return code;
  }

  /** The account a code belongs to (and the code is used up), or null. */
  take(code: string): string | null {
    const key = code
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    const v = this.codes.get(key);
    this.codes.delete(key);
    return v && v.expires > this.now() ? v.accountId : null;
  }
}
