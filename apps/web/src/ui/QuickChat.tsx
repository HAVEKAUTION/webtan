/**
 * Quick chat (D169; browser players have no Discord voice): a button opens a set of fixed phrases; what others send
 * shows for a few seconds by the left edge, in their colour, with a Mute for that player. Nothing can be typed,
 * so there is nothing to moderate.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { QUICK_CHAT } from '@webtan/protocol';
import type { NetSession } from '../session/net';
import { playerColor } from './theme';

const SHOW_MS = 5000;

export function QuickChat({
  session,
  me,
  name,
}: {
  session: NetSession;
  me: number | null;
  name: (p: number) => string;
}) {
  const chats = useSyncExternalStore(session.subscribe, () => session.chats);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const live = chats.filter((c) => now - c.at < SHOW_MS);
  return (
    <>
      <div className="qc-feed" aria-live="polite">
        {live.map((c) => (
          <div key={c.id} className="qc-msg" style={{ ['--pc' as string]: playerColor(c.seat) }}>
            <b>{name(c.seat)}</b> {QUICK_CHAT[c.phrase] ?? ''}
            {c.seat !== me && (
              <button
                className="qc-mute"
                onClick={() => session.mute(c.seat)}
                title={`Hide ${name(c.seat)}'s chat`}
              >
                Mute
              </button>
            )}
          </div>
        ))}
      </div>
      {me !== null && (
        <div className="qc">
          {open && (
            <div className="qc-pick" role="menu" aria-label="Quick chat">
              {QUICK_CHAT.map((p, i) => (
                <button
                  key={p}
                  role="menuitem"
                  onClick={() => {
                    session.chat(i);
                    setOpen(false);
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
          <button className="qc-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            Chat
          </button>
        </div>
      )}
    </>
  );
}
