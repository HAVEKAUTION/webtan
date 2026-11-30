/** Profile > Account: create, sign in, recover, add a passkey, sign out, delete. Plain words throughout. */
import { useState, useSyncExternalStore } from 'react';
import { cleanDisplayName } from '@webtan/protocol';
import { account, passkeysAvailable } from '../../account/account';
import { loadProfile } from '../../profile';

export function AccountTab() {
  const state = useSyncExternalStore(account.subscribe, () => account.state);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const code = useSyncExternalStore(account.subscribe, () => account.pendingRecovery);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (code) return <RecoveryCode code={code} onDone={() => account.clearRecovery()} />;
  if (state.status === 'loading') return <section className="pf-panel">Checking your account...</section>;
  if (state.status === 'offline')
    return (
      <section className="pf-panel">
        <h2>Account</h2>
        <p className="hint">
          Accounts live on the game server, which this page can't reach right now. Everything still works on
          this device.
        </p>
        <button onClick={() => void account.refresh()}>Try again</button>
      </section>
    );
  if (state.status === 'in')
    return (
      <SignedIn
        name={state.account.name}
        friendCode={state.account.friendCode}
        created={state.account.created}
      />
    );

  const can = passkeysAvailable();
  return (
    <div className="pf-account">
      <section className="pf-panel">
        <h2>Why have an account?</h2>
        <ul className="pf-why">
          <li>Your profile, Voyage and stats follow you to any phone or computer.</li>
          <li>Friends can find you by your friend code (coming next).</li>
          <li>Nothing changes about the game: it's free and the same with or without one.</li>
        </ul>
        <p className="hint">
          No password and no email. You sign in with a passkey: your device's own lock (face, fingerprint or
          PIN). We never see it.
        </p>
        {!can && (
          <p className="error">
            Passkeys need a secure page (one starting with https://). Open Webtan from its public address to
            create an account.
          </p>
        )}
      </section>
      <CreateAccount
        disabled={!can || busy}
        onCreate={(name, adult) => run(() => account.signUp(name, adult))}
      />
      <section className="pf-panel">
        <h2>Already have one?</h2>
        <div className="pf-row">
          <button
            className="primary"
            disabled={!can || busy}
            onClick={() => void run(() => account.signIn())}
          >
            Sign in with a passkey
          </button>
        </div>
        <Recover disabled={busy} onRecover={(c) => run(() => account.recover(c))} />
      </section>
      {msg && <p className="error pf-msg">{msg}</p>}
    </div>
  );
}

function CreateAccount({
  disabled,
  onCreate,
}: {
  disabled: boolean;
  onCreate: (name: string, adult: boolean) => void;
}) {
  const [name, setName] = useState(() => loadProfile().name);
  const [adult, setAdult] = useState(false);
  const checked = name.trim() ? cleanDisplayName(name) : null;
  const problem = checked && 'error' in checked ? checked.error : null;
  return (
    <section className="pf-panel">
      <h2>Create an account</h2>
      <label className="field">
        <span>Name others will see</span>
        <input
          value={name}
          maxLength={20}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!problem}
        />
        {problem && <small className="error">{problem}</small>}
      </label>
      <label className="check">
        <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} /> I am 13 or
        older
      </label>
      <div className="pf-row">
        <button
          className="primary"
          disabled={disabled || !adult || !name.trim() || !!problem}
          onClick={() => onCreate(name, adult)}
        >
          Create with a passkey
        </button>
      </div>
      <p className="hint">
        By creating an account you agree to play fair and be kind (About, Fair play). You can delete it at any
        time.
      </p>
    </section>
  );
}

function Recover({ disabled, onRecover }: { disabled: boolean; onRecover: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [c, setC] = useState('');
  if (!open)
    return (
      <button className="link-button" onClick={() => setOpen(true)}>
        Lost your device? Use your recovery code
      </button>
    );
  return (
    <form
      className="pf-row"
      onSubmit={(e) => {
        e.preventDefault();
        onRecover(c);
      }}
    >
      <input
        value={c}
        onChange={(e) => setC(e.target.value)}
        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
        aria-label="Recovery code"
        autoCapitalize="characters"
        spellCheck={false}
      />
      <button type="submit" disabled={disabled || c.replace(/[^a-z0-9]/gi, '').length < 20}>
        Sign in
      </button>
    </form>
  );
}

/** Shown once, after sign-up or recovery: the only way back in if every device with the passkey is lost. */
function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <section className="pf-panel pf-recovery">
      <h2>Your recovery code</h2>
      <p>
        If you ever lose every device that has your passkey, this code gets you back in. <b>Write it down</b>{' '}
        or keep it in your password manager. You won't see it again, and anyone with it can sign in as you.
      </p>
      <code className="pf-code">{code}</code>
      <div className="pf-row">
        <button
          onClick={() =>
            void navigator.clipboard
              ?.writeText(code)
              .then(() => setCopied(true))
              .catch(() => {})
          }
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <label className="check">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I've saved it
        somewhere safe
      </label>
      <div className="pf-row">
        <button className="primary" disabled={!saved} onClick={onDone}>
          Done
        </button>
      </div>
    </section>
  );
}

function SignedIn({ name, friendCode, created }: { name: string; friendCode: string; created: number }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
      if (ok) setMsg(ok);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="pf-account">
      <section className="pf-panel">
        <h2>Signed in as {name}</h2>
        <p>
          Friend code: <code className="pf-code small">{friendCode}</code>
        </p>
        <p className="hint">
          Member since {new Date(created).toLocaleDateString()}. Your profile, Voyage and stats are kept in
          step across your devices.
        </p>
        <div className="pf-row">
          <button disabled={busy} onClick={() => void run(() => account.addPasskey(), 'Passkey added.')}>
            Add a passkey on this device
          </button>
          <button disabled={busy} onClick={() => void run(() => account.signOut())}>
            Sign out
          </button>
          <button disabled={busy} onClick={() => void run(() => account.signOut(true))}>
            Sign out everywhere
          </button>
        </div>
        {msg && <p className={msg.endsWith('added.') ? 'hint' : 'error'}>{msg}</p>}
      </section>
      <section className="pf-panel">
        <h2>Delete account</h2>
        {!deleting ? (
          <button className="danger" onClick={() => setDeleting(true)}>
            Delete my account...
          </button>
        ) : (
          <>
            <p>
              This removes your account, its copy of your profile and your passkeys from the server, for good.
              Your progress stays on this device. Type <b>DELETE</b> to confirm.
            </p>
            <div className="pf-row">
              <input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Type DELETE" />
              <button
                className="danger"
                disabled={busy || confirm !== 'DELETE'}
                onClick={() => void run(() => account.deleteAccount())}
              >
                Delete for good
              </button>
              <button onClick={() => setDeleting(false)}>Keep it</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
