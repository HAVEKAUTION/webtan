/**
 * Quick chat and emotes (D169, D192, D193). Like a mobile card battler's chat: a badge on your own banner opens a
 * panel of emotes and set phrases; what anyone says comes out of *their* banner, a speech bubble or a big emote, so
 * you always see who said it. Nothing can be typed, so there is nothing to moderate. Works online (NetSession) and
 * in games on this device (LocalChat, where the bots sometimes answer).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { EMOTES, QUICK_CHAT } from '@webtan/protocol';
import { emoteDeck, emoteRarity, emotesOwned } from '../progress/emotes';
import { loadShowcase } from '../profile';
import { myGrants } from '../account/account';
import { loadProgress } from '../progress/store';
import type { ChatLine, Chatter } from '../session/types';
import { EmoteArt } from './emotes';

/** How long a line stays over its banner. */
export const SPEAK_MS = 3800;

type Phrase = (typeof QUICK_CHAT)[number];
/** The panel's tabs; phrases keep their protocol numbers, only the display order is grouped here. */
const GROUPS: { tab: string; phrases: Phrase[] }[] = [
  {
    tab: 'Talk',
    phrases: [
      'Hello!',
      'Good luck!',
      'Nice move!',
      'Well played',
      'Thanks!',
      'Oops!',
      'One moment',
      'Let me think...',
      'Your turn!',
      'Good game!',
      'Rematch?',
    ],
  },
  {
    tab: 'Trade',
    phrases: [
      'Anyone have lumber?',
      'Anyone have brick?',
      'Anyone have wool?',
      'Anyone have grain?',
      'Anyone have ore?',
      'I do!',
      'Not me',
      'Check my offer',
      'Deal!',
      'No thanks',
    ],
  },
  {
    tab: 'Banter',
    phrases: [
      'Taking your time?',
      "Dice won't roll themselves!",
      'I smell a robber...',
      'Are you serious?!',
      'So close!',
      'Leave my sheep alone!',
    ],
  },
];

/** The lines still showing, newest per seat. */
export function useSpeech(chatter: Chatter | null): Map<number, ChatLine> {
  const none: ChatLine[] = [];
  const chats = useSyncExternalStore(chatter?.subscribe ?? noSubscribe, () => chatter?.chats ?? none);
  const [now, setNow] = useState(() => Date.now());
  const anyLive = chats.some((c) => now - c.at < SPEAK_MS);
  useEffect(() => {
    if (!chats.length) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [chats, anyLive]);
  const out = new Map<number, ChatLine>();
  for (const c of chats) if (now - c.at < SPEAK_MS) out.set(c.seat, c);
  return out;
}
const noSubscribe = () => () => {};

/** One line coming out of a banner: a speech bubble, or a big emote. */
export function Speech({ line, onMute }: { line: ChatLine; onMute?: () => void }) {
  const e = line.emote !== undefined ? EMOTES[line.emote] : undefined;
  if (e)
    return (
      <div className="speech-emote" key={line.id} title={e.label}>
        <EmoteArt id={e.id} size={92} animate />
      </div>
    );
  return (
    <div className="speech" key={line.id}>
      {QUICK_CHAT[line.phrase ?? -1] ?? ''}
      {onMute && (
        <button className="speech-mute" onClick={onMute} title="Hide this player's chat for this game">
          Mute
        </button>
      )}
    </div>
  );
}

/** The picker, opened from the chat badge on your own banner. */
export function ChatPicker({ chatter, onClose }: { chatter: Chatter; onClose: () => void }) {
  const [tab, setTab] = useState('Emotes');
  // the emote deck you chose in Profile > Emotes (owner 2026-12-05), like a card battler's battle emotes
  const [deck] = useState(() =>
    emoteDeck(loadShowcase().showcase?.emotes, emotesOwned(loadProgress(), myGrants())),
  );
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const say = (f: () => void) => () => {
    f();
    onClose();
  };
  const group = GROUPS.find((g) => g.tab === tab);
  return (
    <div className="qc" role="menu" aria-label="Quick chat">
      <div className="qc-tabs" role="tablist">
        {['Emotes', ...GROUPS.map((g) => g.tab)].map((t) => (
          <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {group ? (
        <div className="qc-phrases">
          {group.phrases.map((p) => (
            <button key={p} role="menuitem" onClick={say(() => chatter.chat(QUICK_CHAT.indexOf(p)))}>
              {p}
            </button>
          ))}
        </div>
      ) : (
        <div className="qc-emotes">
          {deck.map((id) => {
            const i = EMOTES.findIndex((e) => e.id === id);
            const e = EMOTES[i]!;
            return (
              <button
                key={id}
                role="menuitem"
                aria-label={e.label}
                title={e.label}
                className={`rar-${emoteRarity(id)}`}
                onClick={say(() => chatter.emote(i))}
              >
                <EmoteArt id={id} size={54} />
                <small>{e.label}</small>
              </button>
            );
          })}
        </div>
      )}
      {tab === 'Emotes' && <p className="qc-hint">Change these in Profile &gt; Emotes.</p>}
    </div>
  );
}
