import { describe, expect, it } from 'vitest';
import { EMOTES, QUICK_CHAT } from '@webtan/protocol';
import { botReply } from './localChat';

const p = (t: (typeof QUICK_CHAT)[number]) => QUICK_CHAT.indexOf(t);

describe('bots answering quick chat in solo games (D192)', () => {
  it('answer a greeting in kind, and sometimes not at all', () => {
    expect(botReply({ phrase: p('Hello!') }, 0.1)).not.toBeNull();
    expect(botReply({ phrase: p('Hello!') }, 0.9)).toBeNull();
  });
  it('never claim to have made an offer or to hold (or not hold) cards, whatever they are asked', () => {
    for (let i = 0; i < QUICK_CHAT.length; i++)
      for (const roll of [0, 0.15, 0.3, 0.45, 0.59]) {
        const r = botReply({ phrase: i }, roll);
        if (r?.phrase !== undefined)
          expect(['Check my offer', 'I do!', 'Not me']).not.toContain(QUICK_CHAT[r.phrase]);
      }
  });
  it('every answer is a real phrase or emote', () => {
    for (let i = 0; i < QUICK_CHAT.length + EMOTES.length; i++)
      for (const roll of [0, 0.2, 0.4, 0.59]) {
        const r = botReply(i < QUICK_CHAT.length ? { phrase: i } : { emote: i - QUICK_CHAT.length }, roll);
        if (r?.phrase !== undefined) expect(QUICK_CHAT[r.phrase]).toBeDefined();
        if (r?.emote !== undefined) expect(EMOTES[r.emote]).toBeDefined();
      }
  });
});
