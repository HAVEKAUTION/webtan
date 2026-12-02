/**
 * Quick chat and emotes (D169, D192; browser players have no Discord voice): a button opens a row of emotes and a
 * set of fixed phrases. Phrases show for a few seconds by the left edge, in the sender's colour, with a Mute for
 * that player; emotes pop up over the sender's banner. Nothing can be typed, so there is nothing to moderate.
 * Works online (NetSession) and in games on this device (LocalChat, where the bots sometimes answer).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { EMOTES, QUICK_CHAT } from '@webtan/protocol';
import { LocalChat } from '../session/localChat';
import type { ChatLine, Chatter, SeatInfo } from '../session/types';
import { EmoteArt } from './emotes';
import { playerColor } from './theme';

const SHOW_MS = 5000;
const POP_MS = 2600;

export function QuickChat({
  chatter,
  me,
  name,
  open,
  setOpen,
}: {
  chatter: Chatter;
  me: number | null;
  name: (p: number) => string;
  /** The picker is opened from the left toolbar's Chat button (Game.tsx). */
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const chats = useSyncExternalStore(chatter.subscribe, () => chatter.chats);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, setOpen]);
  const live = chats.filter((c) => now - c.at < SHOW_MS);
  return (
    <>
      <div className="qc-feed" aria-live="polite">
        {live.map((c) => (
          <div key={c.id} className="qc-msg" style={{ ['--pc' as string]: playerColor(c.seat) }}>
            <b>{name(c.seat)}</b> {text(c)}
            {c.seat !== me && (
              <button
                className="qc-mute"
                onClick={() => chatter.mute(c.seat)}
                title={`Hide ${name(c.seat)}'s chat`}
              >
                Mute
              </button>
            )}
          </div>
        ))}
      </div>
      {createPortal(
        live
          .filter((c) => c.emote !== undefined && now - c.at < POP_MS)
          .map((c) => <EmotePop key={c.id} line={c} />),
        document.body,
      )}
      {me !== null && open && (
        <div className="qc">
          <div className="qc-pick" role="menu" aria-label="Quick chat">
            <div className="qc-emotes">
              {EMOTES.map((e, i) => (
                <button
                  key={e.id}
                  role="menuitem"
                  aria-label={e.label}
                  title={e.label}
                  onClick={() => {
                    chatter.emote(i);
                    setOpen(false);
                  }}
                >
                  <EmoteArt id={e.id} size={38} />
                </button>
              ))}
            </div>
            <div className="qc-phrases">
              {QUICK_CHAT.map((p, i) => (
                <button
                  key={p}
                  role="menuitem"
                  onClick={() => {
                    chatter.chat(i);
                    setOpen(false);
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function text(c: ChatLine): string {
  if (c.phrase !== undefined) return QUICK_CHAT[c.phrase] ?? '';
  return EMOTES[c.emote ?? -1]?.label ?? '';
}

/** The emote rising over the sender's banner (falls back to the top centre if the banner isn't on screen). */
function EmotePop({ line }: { line: ChatLine }) {
  const e = EMOTES[line.emote ?? -1];
  if (!e) return null;
  const el = document.querySelector(`.banner[data-seat="${line.seat}"]`);
  const r = el?.getBoundingClientRect();
  const x = r && r.width ? r.left + r.width / 2 : window.innerWidth / 2;
  const y = r && r.width ? r.bottom + 8 : 90;
  return (
    <div className="emote-pop" style={{ left: x, top: y, ['--pc' as string]: playerColor(line.seat) }}>
      <EmoteArt id={e.id} size={64} />
    </div>
  );
}

/** Quick chat in a game on this device: your lines show, and the bots sometimes answer (D192). */
export function LocalQuickChat({
  seats,
  me,
  name,
  open,
  setOpen,
}: {
  seats: SeatInfo[];
  me: number | null;
  name: (p: number) => string;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const [chatter] = useState(() => new LocalChat(seats.flatMap((s, i) => (s.kind === 'bot' ? [i] : []))));
  useEffect(() => chatter.setMe(me), [chatter, me]);
  return <QuickChat chatter={chatter} me={me} name={name} open={open} setOpen={setOpen} />;
}
