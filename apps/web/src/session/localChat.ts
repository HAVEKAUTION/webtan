/**
 * Quick chat and emotes in games on this device (D192): the owner plays mostly solo and never found the chat, which
 * was online only. Here your messages show at the table and the bots sometimes answer in kind, with a short,
 * human-ish pause. Bots never pretend to make offers ("Check my offer"), and only one bot answers each message.
 */
import { EMOTES, QUICK_CHAT } from '@webtan/protocol';
import { Emitter, type ChatLine, type Chatter } from './types';

const phrase = (text: (typeof QUICK_CHAT)[number]) => QUICK_CHAT.indexOf(text);
const emote = (id: (typeof EMOTES)[number]['id']) => EMOTES.findIndex((e) => e.id === id);

/** What a bot might say back to a phrase or emote: pure, with the dice passed in (tested). */
export function botReply(
  said: { phrase?: number; emote?: number },
  roll: number,
): Omit<ChatLine, 'id' | 'seat' | 'at'> | null {
  if (roll > 0.6) return null; // bots don't answer everything
  const pick = <T>(xs: T[]) => xs[Math.floor((roll / 0.6) * xs.length) % xs.length]!;
  if (said.phrase !== undefined) {
    const text = QUICK_CHAT[said.phrase];
    switch (text) {
      case 'Hello!':
        return pick([{ phrase: phrase('Hello!') }, { emote: emote('ahoy') }]);
      case 'Good luck!':
        return pick([{ phrase: phrase('Good luck!') }, { phrase: phrase('Thanks!') }]);
      case 'Nice move!':
      case 'Well played':
        return { phrase: phrase('Thanks!') };
      case 'Good game!':
        return pick([
          { phrase: phrase('Good game!') },
          { phrase: phrase('Well played') },
          { emote: emote('gg') },
        ]);
      case 'Oops!':
        return { emote: emote('hmm') };
      case 'Taking your time?':
      case "Dice won't roll themselves!":
        return pick([
          { phrase: phrase('One moment') },
          { emote: emote('zzz') },
          { phrase: phrase('Let me think...') },
        ]);
      case 'I smell a robber...':
        return pick([{ emote: emote('sneaky') }, { emote: emote('hmm') }]);
      case 'Are you serious?!':
      case 'Leave my sheep alone!':
        return pick([{ phrase: phrase('Oops!') }, { emote: emote('sneaky') }]);
      case 'So close!':
        return { emote: emote('wow') };
      case 'Rematch?':
        return { phrase: phrase('Deal!') };
      case undefined:
        return null;
      default:
        // bots don't claim to hold cards they might not have: they just think about it
        if (text.startsWith('Anyone have'))
          return pick([{ phrase: phrase('Let me think...') }, { phrase: phrase('One moment') }]);
        return null;
    }
  }
  if (said.emote !== undefined) {
    const id = EMOTES[said.emote]?.id;
    if (id === 'ahoy') return { emote: emote('ahoy') };
    if (id === 'sheep') return pick([{ emote: emote('sheep') }, { emote: emote('wow') }]);
    if (id === 'heart') return { emote: emote('heart') };
    if (id === 'gg') return { phrase: phrase('Good game!') };
    if (id === 'sneaky' || id === 'ohno') return { emote: emote('hmm') };
    if (id === 'zzz' || id === 'dice') return { phrase: phrase('One moment') };
    if (id === 'trophy' || id === 'crown') return { phrase: phrase('Well played') };
    return null;
  }
  return null;
}

export class LocalChat extends Emitter implements Chatter {
  chats: ChatLine[] = [];
  private nextId = 1;
  private muted = new Set<number>();
  private replyAt = 0;

  private me: number | null = null;

  constructor(private bots: number[]) {
    super();
  }

  /** Whose seat "you" are (changes between players in a hot-seat game). */
  setMe(seat: number | null) {
    this.me = seat;
  }

  private add(line: Omit<ChatLine, 'id' | 'at'>) {
    if (this.muted.has(line.seat)) return;
    this.chats = [...this.chats, { ...line, id: this.nextId++, at: Date.now() }].slice(-6);
    this.emit();
  }

  private say(line: { phrase?: number; emote?: number }) {
    const me = this.me;
    if (me === null) return;
    this.add({ seat: me, ...line });
    const bot = this.bots[Math.floor(Math.random() * this.bots.length)];
    const reply = botReply(line, Math.random());
    // at most one answer every 4 seconds, so spamming doesn't start a bot chorus
    if (bot === undefined || !reply || Date.now() < this.replyAt) return;
    this.replyAt = Date.now() + 4000;
    setTimeout(() => this.add({ seat: bot, ...reply }), 900 + Math.random() * 1400);
  }

  chat(p: number) {
    this.say({ phrase: p });
  }

  emote(e: number) {
    this.say({ emote: e });
  }

  mute(seat: number) {
    this.muted.add(seat);
    this.chats = this.chats.filter((c) => c.seat !== seat);
    this.emit();
  }
}
