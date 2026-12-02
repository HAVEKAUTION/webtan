/**
 * Vote to pause (owner 2026-12-03, casual and ranked; D165). Any seated player asks; every other person at the
 * table votes; when all say yes the game stops: the turn clock, the bots and every action. Limits so it can't be
 * used to stall a game: a vote lasts VOTE_MS, a pause at most PAUSE_MS (then the game carries on by itself), and
 * each player may ask PAUSES_PER_GAME times a game. Any player can resume early. Pure state; the table runs the
 * timers.
 */

export const VOTE_MS = 30_000;
export const PAUSE_MS = 5 * 60_000;
export const PAUSES_PER_GAME = 2;

export interface PauseInfo {
  state: 'vote' | 'paused';
  /** Seat that asked. */
  by: number;
  /** Seats that said yes (the asker included). */
  yes: number[];
  /** When the vote or the pause ends by itself (ms since 1970). */
  until: number;
}

export class PauseVote {
  info: PauseInfo | null = null;
  private used = new Map<number, number>();

  get paused() {
    return this.info?.state === 'paused';
  }

  /** A new game: no pause, everyone's allowance back. */
  reset() {
    this.info = null;
    this.used.clear();
  }

  /** `people`: the seats of the people who vote (connected humans). */
  ask(seat: number, people: number[], now: number): string | null {
    if (!people.includes(seat)) return 'Only players can ask for a pause.';
    if (this.info)
      return this.info.state === 'paused' ? 'The game is already paused.' : 'A pause vote is on.';
    if ((this.used.get(seat) ?? 0) >= PAUSES_PER_GAME)
      return `You've used your ${PAUSES_PER_GAME} pauses this game.`;
    this.used.set(seat, (this.used.get(seat) ?? 0) + 1);
    this.info = { state: 'vote', by: seat, yes: [seat], until: now + VOTE_MS };
    this.settle(people, now);
    return null;
  }

  vote(seat: number, yes: boolean, people: number[], now: number): string | null {
    const v = this.info;
    if (!v || v.state !== 'vote') return 'There is no pause vote.';
    if (!people.includes(seat)) return 'Only players vote.';
    if (!yes) {
      this.info = null; // one no is enough
      return null;
    }
    if (!v.yes.includes(seat)) v.yes.push(seat);
    this.settle(people, now);
    return null;
  }

  resume(seat: number, people: number[]): string | null {
    if (!this.paused) return 'The game is not paused.';
    if (!people.includes(seat)) return 'Only players can resume.';
    this.info = null;
    return null;
  }

  /** Ends a vote or pause whose time is up. True if anything changed. */
  tick(now: number): boolean {
    if (this.info && now >= this.info.until) {
      this.info = null;
      return true;
    }
    return false;
  }

  /** Everyone said yes (or the asker is the only person): pause. */
  private settle(people: number[], now: number) {
    const v = this.info;
    if (v?.state === 'vote' && people.every((p) => v.yes.includes(p)))
      this.info = { state: 'paused', by: v.by, yes: v.yes, until: now + PAUSE_MS };
  }
}
