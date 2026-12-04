/** Profile > Account: create, sign in, recover, add a passkey, sign out, delete. Plain words throughout. */
import { ReportsPanel } from './ReportsPanel';
import { GrantsPanel } from './GrantsPanel';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { cleanDisplayName } from '@webtan/protocol';
import { account, passkeyProblem } from '../../account/account';
import { isDiscord, openLink } from '../../discord/discord';
import { DISCORD_SERVER_INVITE } from '../../links';

/**
 * How you're connected (owner 2026-12-02: passkeys inside Discord and separate PC / phone accounts were confusing).
 * Two ways in, and they are two different accounts:
 *  - inside Discord: your Discord account, signed in automatically on any device (passkeys can't open there);
 *  - on the website: a passkey, which belongs to this web address and the devices that hold it.
 */
function Connection({ name }: { name: string | null }) {
  const host = location.host;
  if (isDiscord())
    return (
      <section className={`pf-panel pf-conn ${name ? 'ok' : 'off'}`}>
        <h2>{name ? `Connected through Discord as ${name}` : 'Not connected'}</h2>
        {name ? (
          <p className="hint">
            Inside Discord your Webtan account is your Discord account: the same on your computer and your
            phone, signed in automatically whenever you open Webtan in Discord. Nothing to set up.
          </p>
        ) : (
          <>
            <p className="hint">
              Inside Discord you sign in with your Discord account, automatically when the game opens. We
              couldn't confirm it just now. Check again; if it still says this, close the activity in Discord
              and start it again.
            </p>
            <button className="primary" onClick={() => void account.refresh()}>
              Check again
            </button>
          </>
        )}
        <p className="hint">Passkeys can't be used inside Discord, so you won't see them here.</p>
      </section>
    );
  return (
    <section className={`pf-panel pf-conn ${name ? 'ok' : 'off'}`}>
      <h2>{name ? `Signed in on this website as ${name}` : 'Not signed in on this website'}</h2>
      <p className="hint">
        On the website you sign in with a passkey. A passkey belongs to this web address (<b>{host}</b>) and
        to the devices that hold it: one made on another address, or on a phone that doesn't sync with this
        device, won't show up here. Use your recovery code to sign in anywhere.
      </p>
      <p className="hint">
        Playing inside Discord uses your Discord account instead, which is a separate Webtan account for now.
      </p>
    </section>
  );
}
import { loadProfile } from '../../profile';

/**
 * Coming back from "Sign in with Discord" on the website (D160): the server sends the browser to /?signin=...
 * Read once at start-up, then taken out of the address bar.
 */
export const webSignInResult: string | null = (() => {
  if (typeof location === 'undefined' || isDiscord()) return null;
  const q = new URLSearchParams(location.search);
  const r = q.get('signin');
  if (!r) return null;
  q.delete('signin');
  history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + location.hash);
  return r;
})();
const WEB_SIGNIN_TEXT: Record<string, string> = {
  failed: "Discord sign-in didn't finish. Try again.",
  busy: 'Too many sign-in tries. Wait a few minutes.',
  unreachable: "Couldn't reach Discord. Try again in a moment.",
};

/** Is Discord sign-in set up on this server? (asked once) */
let discordWeb: Promise<boolean> | null = null;
const discordOnWeb = () =>
  (discordWeb ??= fetch('/api/discord/config')
    .then((r) => r.ok)
    .catch(() => false));

function DiscordWebSignIn({ disabled }: { disabled: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void discordOnWeb().then((ok) => live && setOn(ok));
    return () => {
      live = false;
    };
  }, []);
  if (!on) return null;
  return (
    <section className="pf-panel">
      <h2>Sign in with Discord</h2>
      <p className="hint">
        The same account as when you play inside Discord: your friends, profile and rating, on any computer or
        phone.
      </p>
      {webSignInResult && WEB_SIGNIN_TEXT[webSignInResult] && (
        <p className="error">{WEB_SIGNIN_TEXT[webSignInResult]}</p>
      )}
      <div className="pf-row">
        <button className="primary" disabled={disabled} onClick={() => location.assign('/api/discord/login')}>
          Sign in with Discord
        </button>
      </div>
    </section>
  );
}

/** /link (D243): a code to type in the Webtan Discord server, which joins your Discord to this account. */
function LinkDiscord() {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const get = async () => {
    setBusy(true);
    setErr('');
    try {
      setCode(await account.discordCode());
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="pf-panel">
      <h2>Link your Discord</h2>
      <p className="hint">
        Join your Discord to this account: playing inside Discord then uses it too, and your rewards give you
        their roles in the Webtan Discord server.
      </p>
      {code ? (
        <p>
          In the Webtan Discord server, type <code className="pf-code small">/link {code}</code> in any
          channel. The code works once, for 10 minutes.
        </p>
      ) : null}
      {err && <p className="error">{err}</p>}
      <div className="pf-row">
        <button className="primary" disabled={busy} onClick={() => void get()}>
          {code ? 'New code' : 'Get a code'}
        </button>
        <button onClick={() => openLink(DISCORD_SERVER_INVITE)}>Open the Discord server</button>
      </div>
    </section>
  );
}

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
      <>
        <Connection name={state.account.name} />
        <SignedIn
          name={state.account.name}
          friendCode={state.account.friendCode}
          created={state.account.created}
        />
        {!isDiscord() && state.account.discordLinkable && !state.account.discordLinked && <LinkDiscord />}
        {state.account.owner && <ReportsPanel />}
        {state.account.owner && <GrantsPanel />}
      </>
    );
  if (isDiscord()) return <Connection name={null} />;

  const problem = passkeyProblem();
  const can = problem === null;
  return (
    <div className="pf-account">
      <Connection name={null} />
      <DiscordWebSignIn disabled={busy} />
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
        {problem && <p className="error">{problem}</p>}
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
        {/* inside Discord there's nothing to manage: Discord signs you in every time */}
        {!isDiscord() && (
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
        )}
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
