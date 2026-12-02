/**
 * "Report a bug" (docs/BETA.md section 4, D179): what happened in the player's words, plus (if they agree) this
 * game's record, so the developer can replay it move by move. Sent to our server; nothing personal unless the
 * player ticks "you may contact me".
 */
import { useState, useSyncExternalStore } from 'react';
import { ENGINE_VERSION } from '@webtan/engine';
import { account, call } from '../account/account';
import { isDiscord } from '../discord/discord';
import { CloseButton } from './CloseButton';

export function BugReport({
  where,
  getLog,
  prefill = '',
  onClose,
}: {
  where: string;
  getLog?: () => Promise<unknown>;
  prefill?: string;
  onClose: () => void;
}) {
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const [text, setText] = useState('');
  const [withLog, setWithLog] = useState(true);
  const [contact, setContact] = useState(false);
  const [state, setState] = useState<
    { kind: 'idle' | 'sending' } | { kind: 'sent'; id: string } | { kind: 'error'; message: string }
  >({ kind: 'idle' });

  const send = async () => {
    setState({ kind: 'sending' });
    try {
      const log = getLog && withLog ? await getLog().catch(() => null) : null;
      const r = await call<{ id: string }>('/api/bug-report', {
        text: prefill ? `${text}\n\n${prefill}` : text,
        log,
        where,
        version: `${ENGINE_VERSION} (build ${import.meta.env.VITE_APP_VERSION ?? 'dev'})`,
        platform: isDiscord() ? 'discord' : 'web',
        phone: matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600,
        screen: `${innerWidth}x${innerHeight}`,
        contact: signedIn && contact,
      });
      setState({ kind: 'sent', id: r.id });
    } catch (e) {
      setState({ kind: 'error', message: e instanceof Error ? e.message : 'Could not send it.' });
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="dialog bug-report"
        role="dialog"
        aria-label="Report a bug"
        onClick={(e) => e.stopPropagation()}
      >
        <CloseButton onClose={onClose} />
        <h3>Report a bug</h3>
        {state.kind === 'sent' ? (
          <>
            <p>
              Thank you! Report <b>{state.id}</b> is with us. If it's fixed, the update notes will say so.
            </p>
            <button className="primary" onClick={onClose}>
              Done
            </button>
          </>
        ) : (
          <>
            <label className="field">
              What happened, and what did you expect?
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, 2000))}
                rows={5}
                autoFocus
                placeholder="For example: I placed a road but it went somewhere else."
              />
            </label>
            {getLog && (
              <label className="check">
                <input type="checkbox" checked={withLog} onChange={(e) => setWithLog(e.target.checked)} />
                Include this game's record (lets us replay exactly what happened)
              </label>
            )}
            {signedIn && (
              <label className="check">
                <input type="checkbox" checked={contact} onChange={(e) => setContact(e.target.checked)} />
                You may contact me about this (shows my name with the report)
              </label>
            )}
            <p className="hint">We get your words, your device type and the app version. Nothing else.</p>
            {state.kind === 'error' && <p className="error">{state.message}</p>}
            <button
              className="primary"
              disabled={!text.trim() || state.kind === 'sending'}
              onClick={() => void send()}
            >
              {state.kind === 'sending' ? 'Sending...' : 'Send report'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
