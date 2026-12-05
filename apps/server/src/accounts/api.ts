/**
 * The account endpoints under /api (store.ts says what is kept). Safety rules, all enforced here:
 * - sign-in is by passkey only (no passwords to steal), verified with @simplewebauthn/server;
 * - every POST must come from our own page (Origin check) with a JSON body, so other sites can't act for you;
 * - the sign-in cookie is HttpOnly (page scripts can't read it), SameSite=Lax, Secure on HTTPS;
 * - per-address limits on sign-in and recovery attempts;
 * - names pass the same filter as everywhere else.
 */
import { RANKED_MIN_GAMES, rankedLock, type Reliability } from '@webtan/protocol';
import type { CommunityMaps } from '../maps/community';
import { DEVICE_ACHIEVEMENTS, mergeProgress, type Progress } from '@webtan/protocol/progress';
import type { Reports } from './reports';
import type { BugReports } from '../bugReports';
import type { HttpReq, HttpRes } from '../http';
import { randomBytes } from 'node:crypto';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { cleanDisplayName } from '@webtan/protocol';
import { PerKeyLimit } from '../rateLimit';
import { SESSION_DAYS, isGivableGrant, newAccountId, type Account, type AccountStore } from './store';
import type { Friends } from './friends';
import { isRegion, type Activity } from '../activity';

export const COOKIE = 'webtan_sid';

/** The website's sign-in cookie (passkeys, and Discord sign-in on the website, D160). */
export const sessionCookie = (token: string | null, secure: boolean) =>
  `${COOKIE}=${token ?? ''}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}; Max-Age=${
    token ? SESSION_DAYS * 86_400 : 0
  }`;
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
const FLOW_MS = 5 * 60_000;
const MAX_BODY = 32 * 1024;
const MAX_PROFILE = 16 * 1024;

type Flow =
  | { kind: 'register'; challenge: string; userId: string; name: string; expires: number }
  | { kind: 'addKey'; challenge: string; accountId: string; expires: number }
  | { kind: 'login'; challenge: string; expires: number };

export interface ApiContext {
  store: AccountStore;
  ip: string;
  trustProxy: boolean;
  /** Set in production (e.g. https://webtan.fly.dev); otherwise taken from the request. */
  publicOrigin: string | null;
  friends: Friends;
  activity: Activity;
  /** Players seated at running games right now. */
  playing: () => number;
  /** A player's ranked record (D148), shown on their player card. */
  rankedOf?: (accountId: string) => { rating: number; games: number; wins: number };
  /** The reliability mark (D227). */
  reliabilityOf?: (accountId: string) => Reliability;
  /** Player reports (D163) and the accounts that may act on them. */
  reports?: Reports;
  owners?: Set<string>;
  /** Finished online games needed before ranked and the cup (D226; e2e sets 0). */
  rankedMinGames?: number;
  /** Players' maps (D222). */
  maps?: CommunityMaps;
  /** Bug reports from players (D179). */
  bugs?: BugReports;
  /** Ranked matchmaking (D161). */
  queue?: {
    join: (accountId: string, name: string) => string | null;
    status: (accountId: string) => unknown;
    leave: (accountId: string) => void;
  };
  /** The weekly cup (D219): this week's cup, your run and the board; its own queue. */
  cup?: {
    info: (accountId: string | null) => unknown;
    join: (accountId: string, name: string) => string | null;
    status: (accountId: string) => unknown;
    leave: (accountId: string) => void;
  };
  /** /link codes for the Discord bot (D243); absent when the bot is off. */
  discordLink?: { issue: (accountId: string) => string };
  /** The ranked leaderboard (D149). */
  leaderboard?: () => { name: string; friendCode: string; rating: number; games: number; wins: number }[];
}

/** The site's own origin and passkey "relying party" id, which must match what the browser shows. */
export function siteOf(req: HttpReq, trustProxy: boolean, publicOrigin: string | null) {
  if (publicOrigin) return { origin: publicOrigin, rpID: new URL(publicOrigin).hostname };
  const fwd = trustProxy
    ? String(req.headers['x-forwarded-proto'] ?? '')
        .split(',')[0]
        ?.trim()
    : '';
  const proto = fwd || (req.https ? 'https' : 'http');
  const host = String(req.headers.host ?? 'localhost');
  return { origin: `${proto}://${host}`, rpID: host.replace(/:\d+$/, '').replace(/^\[|\]$/g, '') };
}

/**
 * The parts of a profile a player card shows (D144); history and private bits stay out. Level, stats and
 * achievements come only from what the server counted itself (D162): what a device uploads can't be trusted, so
 * it only supplies cosmetic choices (colour, showcase).
 */
export function publicCard(
  profile: unknown,
  counted?: unknown,
  grants: readonly string[] = [],
): Record<string, unknown> | null {
  const p = profile as { color?: unknown; showcase?: unknown; progress?: { achievements?: unknown } } | null;
  const c = counted as Record<string, unknown> | null | undefined;
  if (!p || typeof p !== 'object') return null;
  // the few achievements only the device can know (the offline guided game), taken from the uploaded profile
  const fromDevice: Record<string, unknown> = {};
  const devAch = p.progress?.achievements;
  if (devAch && typeof devAch === 'object')
    for (const id of DEVICE_ACHIEVEMENTS) {
      const d = (devAch as Record<string, unknown>)[id];
      if (typeof d === 'string' && d.length < 40) fromDevice[id] = d;
    }
  if (!c || typeof c !== 'object')
    return {
      color: p.color,
      showcase: p.showcase,
      progress: Object.keys(fromDevice).length
        ? { xp: 0, achievements: fromDevice, shells: 0, counted: [] }
        : null,
      counted: 'server',
      grants,
    };
  const { xp, stats, achievements, version } = c;
  const all = { ...fromDevice, ...(achievements as Record<string, unknown> | undefined) };
  return {
    color: p.color,
    showcase: p.showcase,
    progress: { version, xp, stats, achievements: all, shells: 0, counted: [] },
    grants,
  };
}

export function readCookie(req: Pick<HttpReq, 'headers'>, name: string): string | undefined {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

/** What the player's own app gets back about their account. */
export const ownView = (a: Account, grants: readonly string[] = []) => ({
  name: a.name,
  friendCode: a.friendCode,
  created: a.created,
  profile: a.profile,
  grants,
});

export class AccountApi {
  private flows = new Map<string, Flow>();
  private authLimit = new PerKeyLimit(30, 10 * 60_000);
  private recoverLimit = new PerKeyLimit(5, 60 * 60_000);
  private writeLimit = new PerKeyLimit(60, 60_000);
  private friendLimit = new PerKeyLimit(20, 60 * 60_000);

  constructor(private now: () => number = Date.now) {}

  /** Handles /api/... requests; false when the path isn't ours. */
  async handle(req: HttpReq, res: HttpRes, ctx: ApiContext): Promise<boolean> {
    const url = new URL(req.url ?? '/', 'http://x');
    if (!url.pathname.startsWith('/api/')) return false;
    const site = siteOf(req, ctx.trustProxy, ctx.publicOrigin);
    const secure = site.origin.startsWith('https:');
    const send = (status: number, body: unknown, cookie?: string) => {
      const h: Record<string, string> = { 'content-type': 'application/json', 'cache-control': 'no-store' };
      if (cookie !== undefined) h['set-cookie'] = cookie;
      res.writeHead(status, h);
      res.end(JSON.stringify(body));
    };
    const fail = (status: number, message: string) => send(status, { error: message });
    const cookie = (token: string | null) => sessionCookie(token, secure);
    // Inside Discord cookies are blocked, so the page sends its session as a header instead (D137). Browsers never
    // add that header by themselves, so a request carrying it can't be forged by another page: no origin check.
    const bearer = /^Bearer ([\w-]{10,100})$/.exec(req.headers.authorization ?? '')?.[1];
    const token = bearer ?? readCookie(req, COOKIE);
    const me = ctx.store.session(token);
    const lockFor = (id: string) =>
      rankedLock(
        (ctx.store.serverProgress(id) as { stats?: { played?: number } } | null)?.stats?.played ?? 0,
        ctx.rankedMinGames ?? RANKED_MIN_GAMES,
      );

    try {
      if (
        ctx.reports &&
        (await ctx.reports.handle(req, res, {
          me,
          store: ctx.store,
          owners: ctx.owners ?? new Set(),
          take: (k) => this.writeLimit.take(k),
          body: () => readJson(req),
        }))
      )
        return true;
      if (
        ctx.maps &&
        (await ctx.maps.handle(req, res, {
          me,
          store: ctx.store,
          owners: ctx.owners ?? new Set(),
          take: (k) => this.writeLimit.take(k),
          body: () => readJson(req, 64_000),
        }))
      )
        return true;
      if (
        ctx.bugs &&
        (await ctx.bugs.handle(req, res, {
          me,
          ip: ctx.ip,
          owners: ctx.owners ?? new Set(),
          body: (max) => readJson(req, max),
        }))
      )
        return true;
      // Owner only (D185): give or take a tester reward by friend code, and list who holds what.
      if (url.pathname === '/api/admin/grants') {
        if (!me || !ctx.owners?.has(me.friendCode)) return (void fail(404, 'Not found.'), true);
        if (req.method === 'POST') {
          const body = await readJson(req);
          const who = ctx.store.byFriendCode(
            String(body?.friendCode ?? '')
              .trim()
              .toUpperCase(),
          );
          if (!who) return (void fail(400, 'No player with that friend code.'), true);
          if (typeof body?.moveFrom === 'string') {
            // D265: move everything an old account earned onto this one (e.g. a passkey account -> Discord)
            const old = ctx.store.byFriendCode(body.moveFrom.trim().toUpperCase());
            if (!old) return (void fail(400, 'No player with the old friend code.'), true);
            if (old.id === who.id) return (void fail(400, 'Those are the same account.'), true);
            ctx.store.moveEarnings(old.id, who.id, (x, y) => mergeProgress(x as Progress, y as Progress));
          } else {
            if (!isGivableGrant(body?.grant)) return (void fail(400, 'Unknown reward.'), true);
            if (body?.on === false) ctx.store.revoke(who.id, body.grant);
            else ctx.store.grant(who.id, body.grant, `given by the owner`);
          }
        }
        return (void send(200, { grants: ctx.store.allGrants() }), true);
      }
      if (req.method === 'GET' && url.pathname === '/api/me')
        return (
          void send(200, {
            account: me && {
              ...ownView(me, ctx.store.grantsOf(me.id)),
              ...(ctx.owners?.has(me.friendCode) ? { owner: true } : {}),
              discordLinked: !!ctx.store.discordIdOf(me.id),
              discordLinkable: !!ctx.discordLink,
            },
          }),
          true
        );
      if (req.method === 'GET' && url.pathname === '/api/activity') {
        const region = url.searchParams.get('region');
        ctx.activity.checkIn(String(url.searchParams.get('v') ?? ''), isRegion(region) ? region : 'eu');
        if (me) ctx.friends.touch(me.id);
        return (
          void send(200, {
            ...ctx.activity.counts(isRegion(region) ? region : null),
            playing: ctx.playing(),
          }),
          true
        );
      }
      // A player's public card (D144): name, colour, showcase and the progress it displays. Never their game
      // history or anything private. Friend codes are shared openly, so anyone may look one up.
      const card = /^\/api\/players\/([A-Za-z0-9]{4,12})$/.exec(url.pathname);
      if (req.method === 'GET' && card) {
        if (!this.writeLimit.take(`card:${ctx.ip}`)) return (void fail(429, 'Slow down a little.'), true);
        const a = ctx.store.byFriendCode(card[1]!);
        if (!a) return (void fail(404, 'No player with that code.'), true);
        return (
          void send(200, {
            name: a.name,
            friendCode: a.friendCode,
            card: publicCard(a.profile, ctx.store.serverProgress(a.id), ctx.store.grantsOf(a.id)),
            ...(ctx.rankedOf ? { ranked: ctx.rankedOf(a.id) } : {}),
            ...(ctx.reliabilityOf ? { reliability: ctx.reliabilityOf(a.id) } : {}),
          }),
          true
        );
      }
      if (url.pathname === '/api/ranked/queue' && ctx.queue) {
        if (!me) return (void fail(401, 'Sign in to play ranked.'), true);
        if (req.method === 'POST') {
          const lock = lockFor(me.id);
          if (lock) return (void fail(403, lock), true);
          if (!this.writeLimit.take(`queue:${me.id}`)) return (void fail(429, 'Slow down a little.'), true);
          const why = ctx.queue.join(me.id, me.name);
          return (
            void (why ? fail(403, why) : send(200, ctx.queue.status(me.id) ?? { state: 'none' })),
            true
          );
        }
        if (req.method === 'GET') return (void send(200, ctx.queue.status(me.id) ?? { state: 'none' }), true);
        if (req.method === 'DELETE') return (ctx.queue.leave(me.id), void send(200, { state: 'none' }), true);
      }
      if (req.method === 'GET' && url.pathname === '/api/cup' && ctx.cup) {
        if (!this.writeLimit.take(`cup:${ctx.ip}`)) return (void fail(429, 'Slow down a little.'), true);
        return (void send(200, ctx.cup.info(me?.id ?? null)), true);
      }
      if (url.pathname === '/api/cup/queue' && ctx.cup) {
        if (!me) return (void fail(401, 'Sign in to play in the cup.'), true);
        if (req.method === 'POST') {
          const lock = lockFor(me.id);
          if (lock) return (void fail(403, lock), true);
          if (!this.writeLimit.take(`queue:${me.id}`)) return (void fail(429, 'Slow down a little.'), true);
          const why = ctx.cup.join(me.id, me.name);
          return (void (why ? fail(403, why) : send(200, ctx.cup.status(me.id) ?? { state: 'none' })), true);
        }
        if (req.method === 'GET') return (void send(200, ctx.cup.status(me.id) ?? { state: 'none' }), true);
        if (req.method === 'DELETE') return (ctx.cup.leave(me.id), void send(200, { state: 'none' }), true);
      }
      if (req.method === 'GET' && url.pathname === '/api/leaderboard') {
        if (!this.writeLimit.take(`board:${ctx.ip}`)) return (void fail(429, 'Slow down a little.'), true);
        return (void send(200, { players: ctx.leaderboard?.() ?? [] }), true);
      }
      if (req.method === 'GET' && url.pathname === '/api/friends') {
        if (!me) return (void fail(401, 'Sign in first.'), true);
        ctx.friends.touch(me.id);
        return (void send(200, ctx.friends.list(me.id)), true);
      }
      if (req.method !== 'POST') return (void fail(405, 'Not allowed.'), true);
      // only our own page may change anything (stops other sites acting for you)
      if (!bearer && req.headers.origin !== site.origin) return (void fail(403, 'Wrong origin.'), true);
      if (!String(req.headers['content-type'] ?? '').startsWith('application/json'))
        return (void fail(415, 'JSON only.'), true);
      const body = await readJson(req);
      if (body === null) return (void fail(400, 'Bad request.'), true);
      this.sweep();

      switch (url.pathname) {
        case '/api/auth/register/options': {
          if (!this.authLimit.take(ctx.ip))
            return (void fail(429, 'Too many tries. Wait a few minutes.'), true);
          if (body.adult !== true)
            return (void fail(400, 'Accounts are for players aged 13 and over.'), true);
          const n = cleanDisplayName(String(body.name ?? ''));
          if ('error' in n) return (void fail(400, n.error), true);
          const userId = newAccountId();
          const options = await generateRegistrationOptions({
            rpName: 'Webtan',
            rpID: site.rpID,
            userName: n.name,
            userID: new TextEncoder().encode(userId) as Uint8Array<ArrayBuffer>,
            attestationType: 'none',
            authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
          });
          return (
            void send(200, {
              flowId: this.flow({ kind: 'register', challenge: options.challenge, userId, name: n.name }),
              options,
            }),
            true
          );
        }
        case '/api/auth/passkey/options': {
          if (!me) return (void fail(401, 'Sign in first.'), true);
          const options = await generateRegistrationOptions({
            rpName: 'Webtan',
            rpID: site.rpID,
            userName: me.name,
            userID: new TextEncoder().encode(me.id) as Uint8Array<ArrayBuffer>,
            attestationType: 'none',
            excludeCredentials: ctx.store
              .passkeysOf(me.id)
              .map((k) => ({ id: k.id, transports: k.transports })),
            authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
          });
          return (
            void send(200, {
              flowId: this.flow({ kind: 'addKey', challenge: options.challenge, accountId: me.id }),
              options,
            }),
            true
          );
        }
        case '/api/auth/register/verify':
        case '/api/auth/passkey/verify': {
          const f = this.take(body.flowId);
          if (!f || f.kind === 'login')
            return (void fail(400, 'That took too long. Please try again.'), true);
          if (f.kind === 'addKey' && f.accountId !== me?.id) return (void fail(401, 'Sign in first.'), true);
          const v = await verifyRegistrationResponse({
            response: body.response as RegistrationResponseJSON,
            expectedChallenge: f.challenge,
            expectedOrigin: site.origin,
            expectedRPID: site.rpID,
            requireUserVerification: false,
          });
          if (!v.verified) return (void fail(400, 'The passkey could not be checked.'), true);
          const c = v.registrationInfo.credential;
          if (ctx.store.passkey(c.id)) return (void fail(400, 'That passkey is already in use.'), true);
          const key = {
            id: c.id,
            publicKey: c.publicKey,
            counter: c.counter,
            transports: c.transports ?? [],
          };
          if (f.kind === 'addKey') {
            ctx.store.addPasskey({ ...key, accountId: f.accountId });
            return (void send(200, { ok: true }), true);
          }
          const { account, recoveryCode } = ctx.store.create(f.userId, f.name, key);
          return (
            void send(
              200,
              { account: ownView(account, ctx.store.grantsOf(account.id)), recoveryCode },
              cookie(ctx.store.startSession(account.id)),
            ),
            true
          );
        }
        case '/api/auth/login/options': {
          if (!this.authLimit.take(ctx.ip))
            return (void fail(429, 'Too many tries. Wait a few minutes.'), true);
          const options = await generateAuthenticationOptions({
            rpID: site.rpID,
            userVerification: 'preferred',
          });
          return (
            void send(200, { flowId: this.flow({ kind: 'login', challenge: options.challenge }), options }),
            true
          );
        }
        case '/api/auth/login/verify': {
          const f = this.take(body.flowId);
          if (!f || f.kind !== 'login')
            return (void fail(400, 'That took too long. Please try again.'), true);
          const response = body.response as AuthenticationResponseJSON;
          const key = typeof response?.id === 'string' ? ctx.store.passkey(response.id) : null;
          if (!key) return (void fail(400, "That passkey isn't linked to an account here."), true);
          const v = await verifyAuthenticationResponse({
            response,
            expectedChallenge: f.challenge,
            expectedOrigin: site.origin,
            expectedRPID: site.rpID,
            credential: {
              id: key.id,
              publicKey: key.publicKey,
              counter: key.counter,
              transports: key.transports,
            },
            requireUserVerification: false,
          });
          if (!v.verified) return (void fail(400, 'The passkey could not be checked.'), true);
          ctx.store.setCounter(key.id, v.authenticationInfo.newCounter);
          const account = ctx.store.get(key.accountId)!;
          return (
            void send(
              200,
              { account: ownView(account, ctx.store.grantsOf(account.id)) },
              cookie(ctx.store.startSession(account.id)),
            ),
            true
          );
        }
        case '/api/auth/recover': {
          if (!this.recoverLimit.take(ctx.ip)) return (void fail(429, 'Too many tries. Wait an hour.'), true);
          const r = ctx.store.recover(String(body.code ?? '').slice(0, 64));
          if (!r) return (void fail(400, "That recovery code doesn't match an account."), true);
          ctx.store.endAllSessions(r.account.id); // whoever had the old sessions is signed out
          return (
            void send(
              200,
              { account: ownView(r.account, ctx.store.grantsOf(r.account.id)), recoveryCode: r.recoveryCode },
              cookie(ctx.store.startSession(r.account.id)),
            ),
            true
          );
        }
        case '/api/auth/logout': {
          if (me && body.everywhere === true) ctx.store.endAllSessions(me.id);
          else if (token) ctx.store.endSession(token);
          return (void send(200, { ok: true }, cookie(null)), true);
        }
        case '/api/account/delete': {
          if (!me) return (void fail(401, 'Sign in first.'), true);
          if (body.confirm !== 'DELETE') return (void fail(400, 'Type DELETE to confirm.'), true);
          ctx.store.delete(me.id);
          return (void send(200, { ok: true }, cookie(null)), true);
        }
        case '/api/account/discord-code': {
          if (!me) return (void fail(401, 'Sign in first.'), true);
          if (!ctx.discordLink) return (void fail(404, 'Linking Discord is not switched on here.'), true);
          if (!this.writeLimit.take(ctx.ip)) return (void fail(429, 'Slow down a little.'), true);
          return (void send(200, { code: ctx.discordLink.issue(me.id) }), true);
        }
        case '/api/account/name': {
          if (!me) return (void fail(401, 'Sign in first.'), true);
          if (!this.writeLimit.take(ctx.ip)) return (void fail(429, 'Slow down a little.'), true);
          const n = cleanDisplayName(String(body.name ?? ''));
          if ('error' in n) return (void fail(400, n.error), true);
          ctx.store.setName(me.id, n.name);
          return (
            void send(200, { account: ownView(ctx.store.get(me.id)!, ctx.store.grantsOf(me.id)) }),
            true
          );
        }
        case '/api/profile': {
          if (!me) return (void fail(401, 'Sign in first.'), true);
          if (!this.writeLimit.take(ctx.ip)) return (void fail(429, 'Slow down a little.'), true);
          const p = body.profile;
          if (!p || typeof p !== 'object' || Array.isArray(p) || JSON.stringify(p).length > MAX_PROFILE)
            return (void fail(400, 'Bad profile.'), true);
          ctx.store.setProfile(me.id, p);
          return (void send(200, { ok: true }), true);
        }
        case '/api/friends/add':
        case '/api/friends/accept':
        case '/api/friends/remove':
        case '/api/friends/block':
        case '/api/friends/unblock':
        case '/api/friends/invite':
        case '/api/friends/dismiss': {
          if (!me) return (void fail(401, 'Sign in first.'), true);
          const other = ctx.store.byFriendCode(
            String(body.code ?? '')
              .trim()
              .slice(0, 12),
          );
          const action = url.pathname.slice('/api/friends/'.length);
          if (action === 'add') {
            if (!this.friendLimit.take(me.id))
              return (void fail(429, 'Too many requests. Try again later.'), true);
            if (!other) return (void fail(404, 'No player with that code.'), true);
            const r = ctx.friends.request(me.id, other.id);
            return (void (r.ok ? send(200, { message: r.message }) : fail(400, r.message)), true);
          }
          if (action === 'dismiss') {
            ctx.friends.dismissInvite(me.id, String(body.code ?? ''));
            return (void send(200, { ok: true }), true);
          }
          if (!other) return (void fail(404, 'No player with that code.'), true);
          if (action === 'accept') {
            const r = ctx.friends.accept(me.id, other.id);
            return (void (r.ok ? send(200, { message: r.message }) : fail(400, r.message)), true);
          }
          if (action === 'remove') ctx.friends.remove(me.id, other.id);
          if (action === 'block') ctx.friends.block(me.id, other.id);
          if (action === 'unblock') ctx.friends.unblock(me.id, other.id);
          if (action === 'invite') {
            if (!this.writeLimit.take(ctx.ip)) return (void fail(429, 'Slow down a little.'), true);
            const table = String(body.table ?? '').toUpperCase();
            if (!/^[A-Z2-9]{5}$/.test(table)) return (void fail(400, 'Bad table code.'), true);
            const err = ctx.friends.invite(me, other.id, table);
            if (err) return (void fail(400, err), true);
          }
          return (void send(200, { ok: true }), true);
        }
        default:
          return (void fail(404, 'Not found.'), true);
      }
    } catch (e) {
      console.error('account api:', e instanceof Error ? e.message : e);
      return (void fail(400, 'Something went wrong. Please try again.'), true);
    }
  }

  private flow(f: DistOmit<Flow, 'expires'>): string {
    if (this.flows.size > 10_000) this.flows.clear(); // a flood can't grow memory without limit
    const id = randomBytes(16).toString('base64url');
    this.flows.set(id, { ...f, expires: this.now() + FLOW_MS } as Flow);
    return id;
  }

  /** A flow is used once. */
  private take(id: unknown): Flow | null {
    if (typeof id !== 'string') return null;
    const f = this.flows.get(id);
    this.flows.delete(id);
    return f && f.expires > this.now() ? f : null;
  }

  private sweep() {
    const t = this.now();
    for (const [id, f] of this.flows) if (f.expires <= t) this.flows.delete(id);
  }
}

export async function readJson(req: HttpReq, max = MAX_BODY): Promise<Record<string, unknown> | null> {
  const raw = await req.body(max);
  if (!raw) return null;
  try {
    const v = JSON.parse(new TextDecoder().decode(raw)) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
