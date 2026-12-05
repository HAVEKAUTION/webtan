/**
 * Webtan as a Discord Activity (docs/DISCORD.md, O2). Switches on only when Discord opens the page (it adds
 * frame_id and instance_id to the address); the normal web version never loads any of this.
 *
 * Inside Discord every request goes through Discord's proxy, which reaches our server under "/.proxy".
 * Sign-in: the SDK asks Discord for a one-time code, our server swaps it for an access token (the client secret
 * stays on the server, accounts/discord.ts) and signs the player in to their Webtan account, then the SDK is told
 * who they are. Everyone who launched the Activity together shares an instanceId, which is their table.
 */
import { activityFor, type Where } from './presence';
import type { DiscordSDK } from '@discord/embedded-app-sdk';

const params = () => new URLSearchParams(typeof location === 'undefined' ? '' : location.search);

/** True when Discord is running the page. */
export function isDiscord(): boolean {
  const p = params();
  return p.has('frame_id') && p.has('instance_id');
}

/** Prefix for our own server's paths: Discord's proxy inside Discord, nothing on the web. */
export const apiBase = () => (isDiscord() ? '/.proxy' : '');

export interface DiscordStart {
  name: string;
  /** Webtan sign-in token: sent when joining a table (cookies may be blocked inside Discord). */
  session: string;
  instanceId: string;
  sdk: DiscordSDK;
}

let sdkRef: DiscordSDK | null = null;
let signedIn: DiscordStart | null = null;
let sdkReady: Promise<DiscordSDK> | null = null;

/** Who is signed in through Discord (null on the web, or before sign-in). */
export const discordStart = () => signedIn;

/** Online sessions inside Discord: through the proxy, signed in by token (cookies are blocked there). */
export const discordNetOptions = () =>
  signedIn ? { base: apiBase(), session: signedIn.session } : isDiscord() ? { base: apiBase() } : {};

/** The header that signs account requests in inside Discord (D137); nothing on the web. */
export const discordAuthHeader = (): Record<string, string> =>
  signedIn ? { authorization: `Bearer ${signedIn.session}` } : {};

/** A step that must finish in time; a stall becomes a message naming the step (to tell Claude). */
function step<T>(name: string, p: Promise<T>, seconds = 20): Promise<T> {
  return Promise.race([
    p.catch((e: unknown) => {
      const why =
        e instanceof Error
          ? e.message
          : typeof e === 'object' && e && 'message' in e
            ? String(e.message)
            : '';
      throw new Error(`${name} failed${why ? `: ${why}` : ''}`);
    }),
    new Promise<T>((_, no) =>
      setTimeout(() => no(new Error(`${name}: Discord did not answer`)), seconds * 1000),
    ),
  ]);
}

/** Connect to Discord and sign in. Throws a message for the player when something fails. */
export async function startDiscord(): Promise<DiscordStart> {
  const config = await step('Reaching the game server', fetch(`${apiBase()}/api/discord/config`)).catch(
    () => null,
  );
  const { clientId } = ((await config?.json().catch(() => null)) ?? {}) as { clientId?: string };
  if (!config?.ok || !clientId) throw new Error("This server isn't set up for Discord yet.");
  // One connection to Discord per page, kept for retries: Discord's handshake happens once, at launch, so a
  // second SDK (or a page reload) is never answered ("Connecting to Discord: Discord did not answer").
  if (!sdkReady) {
    const { DiscordSDK } = await import('@discord/embedded-app-sdk');
    const made = new DiscordSDK(clientId);
    sdkReady = step('Connecting to Discord', made.ready()).then(() => made);
    sdkReady.catch(() => (sdkReady = null));
  }
  const sdk = await sdkReady;
  const { code } = await step(
    'Discord sign-in',
    sdk.commands.authorize({
      client_id: clientId,
      response_type: 'code',
      state: '',
      prompt: 'none',
      // rpc.activities.write: the line on your Discord profile while you play (D262); without it Discord ignores it
      scope: ['identify', 'rpc.activities.write'],
    }),
    120, // the player may be reading the Authorize window
  );
  const r = await step(
    'Signing in to Webtan',
    fetch(`${apiBase()}/api/discord/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    }),
  );
  const body = (await r.json().catch(() => ({}))) as {
    access_token?: string;
    session?: string;
    name?: string;
    error?: string;
  };
  if (!r.ok || !body.access_token || !body.session) throw new Error(body.error ?? 'Discord sign-in failed.');
  await step('Finishing Discord sign-in', sdk.commands.authenticate({ access_token: body.access_token }));
  sdkRef = sdk;
  showPresence(wantedPresence);
  // No orientation lock (owner 2026-12-02): our landscape lock made Discord letterbox the game, and any extra
  // request here is one more thing that can go wrong after sign-in. The Discord portal's own default applies.
  signedIn = { name: body.name ?? 'Player', session: body.session, instanceId: sdk.instanceId, sdk };
  return signedIn;
}

/** Ask Discord to turn on hardware acceleration (shown when the 3D board can't start). */
export function askForAcceleration() {
  void sdkRef?.commands.encourageHardwareAcceleration().catch(() => {});
}

/** Opens a link outside the game: inside Discord through Discord's own dialog (pages can't open windows there). */
export function openLink(url: string) {
  if (sdkRef) void sdkRef.commands.openExternalLink({ url }).catch(() => {});
  else window.open(url, '_blank', 'noopener');
}

/** Opens one of the Discord server's channels (from the game server, D244), or the invite if it can't be found. */
export function openCommunity(key: 'knownIssues' | 'bugReports', invite: string) {
  type Links = Partial<Record<string, string | null>>;
  void fetch(`${apiBase()}/api/community`)
    .then((r): Promise<Links> | Links => (r.ok ? (r.json() as Promise<Links>) : {}))
    .catch((): Links => ({}))
    .then((c) => openLink(c[key] ?? invite));
}

/** Discord's own "invite to this activity" window (D156). False outside Discord. */
export async function openDiscordInvite(): Promise<boolean> {
  if (!sdkRef) return false;
  try {
    await sdkRef.commands.openInviteDialog();
    return true;
  } catch {
    return false;
  }
}

let lastPresence = '';
let wantedPresence: Where = { at: 'menu' };
/**
 * What your Discord profile shows (discord/presence.ts, D262). Only sent when it changed; ignored if refused.
 * Before sign-in finishes it is remembered and sent then.
 */
export function showPresence(where: Where) {
  wantedPresence = where;
  if (!sdkRef) return;
  const activity = activityFor(where);
  const key = JSON.stringify(activity);
  if (key === lastPresence) return;
  lastPresence = key;
  void sdkRef.commands.setActivity({ activity }).catch(() => (lastPresence = ''));
}
