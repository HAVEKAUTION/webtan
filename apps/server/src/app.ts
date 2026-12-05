/**
 * Everything the Webtan server does, in one place that does not care where it runs (D245): game tables, accounts,
 * ranked and cup queues, bug reports and the Discord bot. Two homes build it from a `Platform`:
 * - main.ts, the home server (Node: files, Node's SQLite, the `ws` library, the built web app from disk);
 * - apps/cloud, Cloudflare (a Durable Object's SQLite, its WebSockets; static files are Cloudflare's).
 */
import type { GameLog } from '@webtan/engine';
import {
  CUP_FINALIST_WINS,
  CUP_MAX_WINS,
  PROTOCOL_VERSION,
  KEEP_KINDS,
  checkText,
  cleanKept,
  clipChars,
  stripInvisible,
  isKeepKind,
  weeklyCup,
  type ServerMessage,
} from '@webtan/protocol';
import { applyResult, assessGame, emptyProgress, levelOf, type Progress } from '@webtan/protocol/progress';
import { AccountApi, COOKIE, readCookie, readJson, siteOf } from './accounts/api';
import { DiscordAuth, readDiscordConfig } from './accounts/discord';
import { Friends } from './accounts/friends';
import { Reports, lopsidedTrades, readOwners } from './accounts/reports';
import { AccountStore } from './accounts/store';
import { Activity, isRegion } from './activity';
import { TICK_MS, Watchers, type Watcher } from './watch';
import { handleAdmin } from './admin';
import { BugReports } from './bugReports';
import { handleClientError } from './clientErrors';
import { CupStore } from './cup/store';
import type { Db } from './db';
import { startDiscordBot } from './discordBot/wire';
import type { Files } from './files';
import type { HostingConfig } from './hosting';
import type { HttpReq, HttpRes } from './http';
import { CommunityMaps } from './maps/community';
import { PlayCounts, handlePlayCount } from './playCounts';
import { Matchmaker } from './ranked/queue';
import { RankedStore } from './ranked/store';
import { Presence } from './presence';
import { MAX_GAME, MatchHistory, cleanMatch } from './accounts/matches';
import { Kept } from './accounts/keep';
import { DISCORD_SHARED, PerKeyLimit, RateLimit, SHARED_FACTOR, rateKey } from './rateLimit';
import { ReliabilityStore } from './reliability/store';
import type { Room } from './room';
import { LAN_CODE, Rooms, accountSeatId, normaliseCode, publicId, type SavedRooms } from './rooms';
import { parseClientMessage } from './validate';

export interface Platform {
  env: Record<string, string | undefined>;
  config: HostingConfig;
  /** The accounts database (every store shares it). */
  db: Db;
  files: Files;
  /** Repeats `fn` every `ms` while the server runs. */
  every(ms: number, fn: () => void): void;
  /** Writes are budgeted on Cloudflare (D245): how often a running table's save and game log may be written. */
  saveEveryMs: number;
}

/** A player's connection, from the `ws` library (home server) or Cloudflare's WebSocketPair. */
export interface GameSocket {
  send(text: string): void;
  close(code?: number, reason?: string): void;
  isOpen(): boolean;
}

/** What the server wants told about one connection. */
export interface SocketHandlers {
  message(text: string): void;
  closed(): void;
}

const ROOMS_FILE = 'rooms.json';
const CUP_STEP = 200;

/** Names at a table: invisible and direction characters gone, at most 20 characters (moderation.ts). */
export function cleanName(raw: string): string {
  const name = clipChars(stripInvisible(raw), 20).trim();
  // others will see this name: anything rude or posing as staff becomes plain "Player" (moderation.ts)
  return name && !checkText(name, 'name') ? name : 'Player';
}

/** Paths through Discord's proxy may keep its "/.proxy" prefix; the game is the same either way. */
export function stripProxy(url: string | undefined): string {
  const u = url ?? '/';
  return u.startsWith('/.proxy/') ? u.slice(7) : u;
}

export function createApp(p: Platform) {
  /** When this server (or Cloudflare hub) started: after a deploy it should be recent (D248). */
  const startedAt = new Date().toISOString();
  const { env, config, files } = p;
  const accounts = new AccountStore(p.db);
  p.every(3_600_000, () => accounts.sweep());
  const api = new AccountApi();
  const discord = new DiscordAuth(
    readDiscordConfig(env),
    accounts,
    (raw) => cleanName(raw),
    undefined,
    (req) => siteOf(req, config.trustProxy, config.publicOrigin).origin,
  );
  const friends = new Friends(accounts.db);
  const activity = new Activity();

  // Game logs are saved as the game goes, so a bug in an online game can always be replayed. Old ones go after
  // LOG_KEEP_DAYS, and bug reports the same way, counted from their last change (the privacy page promises it; D242).
  const prune = () => {
    files.prune('logs', config.logKeepDays);
    files.prune('bugs', config.logKeepDays);
  };
  prune();
  p.every(86_400_000, prune);
  // One file per game: <code>-<server start time>-game<N>.json (the theatre can open any of them).
  const runStamp = new Date().toISOString().replace(/[:.]/g, '-');
  // The newest log of each game not yet written; written one at a time, each write taking the newest (D186).
  const latest = new Map<string, GameLog>();
  const due = new Set<string>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  let busy: Promise<void> | null = null;
  const pump = () => {
    if (busy) return;
    const name = due.values().next().value;
    if (name === undefined) return;
    due.delete(name);
    const log = latest.get(name);
    latest.delete(name);
    if (!log) return pump();
    busy = files
      .writeLater(name, JSON.stringify(log))
      .catch((e: unknown) => console.error('Could not save a game log:', e))
      .finally(() => {
        busy = null;
        pump();
      });
  };
  const markDue = (name: string) => {
    const t = timers.get(name);
    if (t) clearTimeout(t);
    timers.delete(name);
    due.add(name);
    pump();
  };
  function saveLog(code: string, log: GameLog, gameId: number) {
    const name = `logs/${code.toLowerCase()}-${runStamp}-game${gameId}.json`;
    latest.set(name, log);
    if (p.saveEveryMs <= 0) return markDue(name);
    if (!timers.has(name))
      timers.set(
        name,
        setTimeout(() => markDue(name), p.saveEveryMs),
      );
  }
  const flushLogs = async () => {
    for (const name of [...latest.keys()]) markDue(name);
    while (busy) await busy;
  };

  const ranked = new RankedStore(accounts.db);
  const cups = new CupStore(accounts.db);
  const communityMaps = new CommunityMaps(accounts.db);
  const reliability = new ReliabilityStore(accounts.db);
  const playCounts = new PlayCounts(accounts.db);
  const reports = new Reports(accounts.db);
  const owners = readOwners(env.OWNER_FRIEND_CODES, env.OWNER_DISCORD_IDS, (code) => {
    const a = accounts.byFriendCode(code);
    return a ? accounts.discordIdOf(a.id) : null;
  });
  /** Ranked cooldowns (D148) and bans from reports (D163). */
  const rankedCheck = (ids: string[], names: string[]) => {
    const banned = ids.findIndex((id) => reports.rankedBanned(id));
    if (banned >= 0) return `${names[banned]} can't play ranked games.`;
    return ranked.check(ids, names);
  };
  const rooms = new Rooms(saveLog, Date.now, {
    check: rankedCheck,
    trades: (ids, events) => reports.noteRankedTrades(ids, lopsidedTrades(events)),
    record: (code, seats) => ranked.record(code, seats),
    // weekly cup runs (D219); a run that ends well earns its reward then and there
    cup: (cup, seats) => {
      const out = cups.record(cup, seats);
      out.forEach(({ run }, i) => {
        if (!run.done) return;
        const id = seats[i]!.accountId;
        if (run.wins >= CUP_FINALIST_WINS) accounts.grant(id, 'cupFinalist', cup);
        if (run.wins >= CUP_MAX_WINS) accounts.grant(id, 'cupChampion', cup);
      });
      return out;
    },
    // XP and achievements counted by the server from the games it ran (D162), so player cards can't be faked
    reliability: (what, ids) => reliability[what](ids),
    reliabilityOf: (id) => reliability.get(id),
    progress: (log, seats) => {
      const date = new Date().toISOString();
      for (const { accountId, seat, opponents } of seats) {
        try {
          const before = (accounts.serverProgress(accountId) as Progress | null) ?? emptyProgress();
          const result = assessGame(log, seat, before, opponents);
          if (result) accounts.setServerProgress(accountId, applyResult(before, result, date));
        } catch (e) {
          console.error('Could not count progress:', e);
        }
      }
    },
  });
  // Ranked matchmaking (D161): a table is made for each group the queue finds; they come in with its code.
  const matchmaker = new Matchmaker((ids) => {
    const made = rooms.create();
    if (!made) return null;
    made.room.reserve(ids);
    return made.code;
  });
  // The weekly cup's own queue (D219): players meet others on a similar run (wins count like rating points), and
  // the table plays the cup of the week it was made in.
  const cupQueue = new Matchmaker((ids) => {
    const made = rooms.create();
    if (!made) return null;
    made.room.reserve(ids, weeklyCup(Date.now()));
    return made.code;
  });
  p.every(2_000, () => {
    matchmaker.tick(Date.now());
    cupQueue.tick(Date.now());
  });

  // bug reports (D179); a summary to Discord when the owner set BUG_WEBHOOK_URL
  const bugs = new BugReports(files, env.BUG_WEBHOOK_URL?.trim() || null);
  bugs.onFixed = (b) => {
    if (b.account && accounts.get(b.account.id)) accounts.grant(b.account.id, 'bugHunter', `bug ${b.id}`);
  };
  // the Webtan bot (D237): bug posts, roles, patch notes and slash commands, when the owner gave it a token
  const discordBot = startDiscordBot(env, {
    files,
    accounts,
    owners,
    bugs,
    profileOf: (a) => {
      const pr = (accounts.serverProgress(a.id) as Progress | null) ?? emptyProgress();
      const r = ranked.get(a.id);
      return `**${a.name}**: level ${levelOf(pr.xp).level}, ${pr.stats.played} games, ${pr.stats.wins} wins${r.games ? `; ranked rating ${Math.round(r.rating)} over ${r.games} games` : ''}.`;
    },
  });

  // Running tables survive a restart or deploy (RELEASE_PLAN 1.3, D159): saved every few seconds (skipped when
  // nothing changed, D186) and at shutdown, read back at start-up; players reconnect to their own seats.
  if (env.E2E_FRESH === '1') files.remove(ROOMS_FILE);
  try {
    const saved = files.read(ROOMS_FILE);
    if (saved) {
      const back = rooms.restore(JSON.parse(saved) as SavedRooms);
      if (back) console.log(`Restored ${back} table${back === 1 ? '' : 's'} from before the restart.`);
    }
  } catch (e) {
    console.error('Could not restore tables:', e);
  }
  let saving = false;
  let closing = false;
  let lastSaved = '';
  const saveRoomsSoon = () => {
    if (saving || closing) return;
    const t0 = Date.now();
    const json = rooms.saveJson();
    const ms = Date.now() - t0;
    if (ms > 200) console.warn(`Saving tables took ${ms} ms (${Math.round(json.length / 1024)} KB)`);
    const body = json.replace(/"savedAt":\d+,/, '');
    if (body === lastSaved) return;
    saving = true;
    files
      .writeLater(ROOMS_FILE, json)
      .then(
        () => void (lastSaved = body),
        (e: unknown) => console.error('Could not save tables:', e),
      )
      .finally(() => (saving = false));
  };
  // at most every 10 s even where writes are budgeted: Cloudflare restarts the hub on every update (and now and then
  // on its own), and the tables come back as last saved (D249). Unchanged tables cost no write.
  p.every(Math.max(5_000, Math.min(p.saveEveryMs, 10_000)), saveRoomsSoon);

  /** Every web request the server answers itself; false means "not mine" (the caller serves the web app). */
  async function http(req: HttpReq, res: HttpRes, address: string): Promise<boolean> {
    // what per-address limits count by: Discord players share Discord's addresses (D249)
    const ip = rateKey(address, req.headers, () => {
      const bearer = /^Bearer ([\w-]{10,100})$/.exec(req.headers.authorization ?? '')?.[1];
      return accounts.session(bearer ?? readCookie(req, COOKIE))?.id;
    });
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    // for the host's health checks and uptime monitors
    if (path === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, protocol: PROTOCOL_VERSION, tables: rooms.size, since: startedAt }));
      return true;
    }
    // where the Discord server's channels are, for links in Settings > Help (D244)
    if (req.method === 'GET' && req.url === '/api/community') {
      const ids = discordBot?.bot.ids();
      const channel = (key: string) =>
        ids?.channels[key] ? `https://discord.com/channels/${ids.guildId}/${ids.channels[key]}` : null;
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ knownIssues: channel('knownIssues'), bugReports: channel('bugReports') }));
      return true;
    }
    if (req.method === 'GET' && req.url === '/api/tables') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ tables: rooms.openTables() }));
      return true;
    }
    // the owner's tools (D245): reports and the data import, only with the ADMIN_TOKEN secret
    if (
      await handleAdmin(req, res, { token: env.ADMIN_TOKEN, files, bugs, db: accounts.db, accounts }, (max) =>
        readJson(req, max),
      )
    )
      return true;
    // one place at a time (D252): check-ins and "Play here"
    if (path === '/api/here' || path === '/api/here/leave') {
      const answer = (status: number, value: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(JSON.stringify(value));
        return true;
      };
      if (req.method !== 'POST') return answer(405, { error: 'Not allowed.' });
      const body = (await readJson(req, 1024)) as {
        device?: unknown;
        where?: unknown;
        take?: unknown;
      } | null;
      if (!body || !Presence.validDevice(body.device)) return answer(400, { error: 'Bad request.' });
      // leaving needs only the page's own secret, random id (sent as the page closes, without sign-in headers)
      if (path === '/api/here/leave') return (presence.leave(body.device), answer(200, { ok: true }));
      const bearer = /^Bearer ([\w-]{10,100})$/.exec(req.headers.authorization ?? '')?.[1];
      // another site may not take your account away from your own window
      const origin = siteOf(req, config.trustProxy, config.publicOrigin).origin;
      if (!bearer && req.headers.origin !== origin) return answer(403, { error: 'Wrong origin.' });
      const me = accounts.session(bearer ?? readCookie(req, COOKIE));
      if (!me) return answer(401, { error: 'Sign in first.' });
      const where = body.where === 'discord' ? 'discord' : 'web';
      return answer(200, presence.here(me.id, body.device, where, body.take === true));
    }
    // your recent matches, kept with your account (D253)
    if (path === '/api/matches') {
      const answer = (status: number, value: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(JSON.stringify(value));
        return true;
      };
      const bearer = /^Bearer ([\w-]{10,100})$/.exec(req.headers.authorization ?? '')?.[1];
      const me = accounts.session(bearer ?? readCookie(req, COOKIE));
      if (!me) return answer(401, { error: 'Sign in first.' });
      if (req.method === 'GET') return answer(200, { games: matches.list(me.id) });
      if (req.method !== 'POST') return answer(405, { error: 'Not allowed.' });
      const origin = siteOf(req, config.trustProxy, config.publicOrigin).origin;
      if (!bearer && req.headers.origin !== origin) return answer(403, { error: 'Wrong origin.' });
      if (!matchLimit.take(me.id)) return answer(429, { error: 'Slow down a little.' });
      const game = cleanMatch((await readJson(req, MAX_GAME + 1024))?.game);
      if (!game) return answer(400, { error: 'That is not a game record.' });
      matches.add(me.id, game);
      return answer(200, { ok: true });
    }
    // My islands and saved rule sets, kept with your account (D261)
    const keepKind = /^\/api\/keep\/(\w+)$/.exec(path)?.[1];
    if (keepKind !== undefined) {
      const answer = (status: number, value: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(JSON.stringify(value));
        return true;
      };
      if (!isKeepKind(keepKind)) return answer(404, { error: 'Not found.' });
      const bearer = /^Bearer ([\w-]{10,100})$/.exec(req.headers.authorization ?? '')?.[1];
      const me = accounts.session(bearer ?? readCookie(req, COOKIE));
      if (!me) return answer(401, { error: 'Sign in first.' });
      if (req.method === 'GET') return answer(200, { items: kept.list(me.id, keepKind) });
      if (req.method !== 'POST') return answer(405, { error: 'Not allowed.' });
      const origin = siteOf(req, config.trustProxy, config.publicOrigin).origin;
      if (!bearer && req.headers.origin !== origin) return answer(403, { error: 'Wrong origin.' });
      if (!keepLimit.take(me.id)) return answer(429, { error: 'Slow down a little.' });
      const items = cleanKept((await readJson(req, KEEP_KINDS[keepKind].bytes + 1024))?.items, keepKind);
      if (!items) return answer(400, { error: 'That is not a list I can keep.' });
      return answer(200, { items: kept.merge(me.id, keepKind, items) });
    }
    if (await handleClientError(req, res, ip, files, () => readJson(req))) return true;
    if (await handlePlayCount(req, res, ip, playCounts, () => readJson(req))) return true;
    if (discordBot?.interactions && (await discordBot.interactions.handle(req, res))) return true;
    if (await discord.handle(req, res, ip, () => readJson(req))) return true;
    return api.handle(req, res, {
      store: accounts,
      ip,
      trustProxy: config.trustProxy,
      friends,
      activity,
      playing: () => rooms.playing(),
      rankedOf: (id) => {
        const r = ranked.get(id);
        return { rating: r.rating, games: r.games, wins: r.wins };
      },
      reliabilityOf: (id) => reliability.get(id),
      leaderboard: () => ranked.top(),
      cup: {
        info: (id) => {
          const cup = weeklyCup(Date.now());
          return {
            cup,
            run: id ? cups.active(id, cup.id) : null,
            best: id ? cups.best(id, cup.id) : null,
            board: cups.top(cup.id, 30),
            inQueue: cupQueue.size,
          };
        },
        join: (id, name) => {
          const why = rankedCheck([id], [name]);
          if (why) return why.replace('ranked games', 'cup matches');
          const cup = weeklyCup(Date.now());
          const run = cups.activeOrNew(id, cup.id);
          cupQueue.join(id, run.wins * CUP_STEP, Date.now());
          return null;
        },
        status: (id) => cupQueue.status(id, Date.now()),
        leave: (id) => cupQueue.leave(id),
      },
      reports,
      owners,
      bugs,
      maps: communityMaps,
      rankedMinGames: env.RANKED_MIN_GAMES ? Number(env.RANKED_MIN_GAMES) : undefined,
      queue: {
        join: (id, name) => {
          const why = rankedCheck([id], [name]);
          if (why) return why;
          matchmaker.join(id, ranked.get(id).rating, Date.now());
          return null;
        },
        status: (id) => matchmaker.status(id, Date.now()),
        leave: (id) => matchmaker.leave(id),
      },
      publicOrigin: config.publicOrigin,
      discordLink: discordBot?.codes,
    });
  }

  /** Per-address limits: concurrent connections, and how fast one address may open new tables. */
  // connections from one address; raised only for a local load test (pnpm load-test)
  const MAX_CONNECTIONS_PER_IP = Number(env.CONNECTIONS_PER_IP ?? 24);
  /** Wrong table codes per address (or Discord account) in 10 minutes before joining by code pauses. */
  const wrongCodes = new PerKeyLimit(30, 10 * 60_000);
  const connectionsByIp = new Map<string, number>();
  // new tables per minute from one address; raised only for a local load test (pnpm load-test)
  const presence = new Presence();
  // open pages kept up to date over their socket instead of polling (D271)
  const watchers = new Watchers({ friends, presence, activity, playing: () => rooms.playing() });
  // the timer runs only while a page watches, so an empty server (or Cloudflare hub) can go to sleep
  let watchTick: ReturnType<typeof setInterval> | null = null;
  const watchTimer = () => {
    if (watchers.size && !watchTick) {
      watchTick = setInterval(() => watchers.tick(), TICK_MS);
      (watchTick as { unref?: () => void }).unref?.();
    } else if (!watchers.size && watchTick) {
      clearInterval(watchTick);
      watchTick = null;
    }
  };
  const matches = new MatchHistory(accounts.db);
  const matchLimit = new PerKeyLimit(30, 60 * 60_000);
  const kept = new Kept(accounts.db);
  const keepLimit = new PerKeyLimit(120, 60 * 60_000);
  const creations = new PerKeyLimit(Number(env.TABLES_PER_MINUTE ?? 5), 60_000);

  /**
   * A player's game connection (/ws). `headers` are the upgrade request's (for the sign-in cookie). Returns what
   * to call when a message arrives and when the connection closes.
   */
  function connect(ws: GameSocket, address: string, headers: HttpReq['headers']): SocketHandlers {
    const ip = rateKey(address, headers, () => accounts.session(readCookie({ headers }, COOKIE))?.id);
    const open = (connectionsByIp.get(ip) ?? 0) + 1;
    connectionsByIp.set(ip, open);
    let counted = true;
    const uncount = () => {
      if (!counted) return;
      counted = false;
      const left = (connectionsByIp.get(ip) ?? 1) - 1;
      if (left <= 0) connectionsByIp.delete(ip);
      else connectionsByIp.set(ip, left);
    };
    if (open > MAX_CONNECTIONS_PER_IP * (ip === DISCORD_SHARED ? SHARED_FACTOR : 1)) {
      ws.close(1008, 'too many connections');
      return { message: () => {}, closed: uncount };
    }
    let clientId: string | null = null;
    let accountId: string | null = null;
    let room: Room | null = null;
    let detach: (() => void) | null = null;
    let watcher: Watcher | null = null;
    // Flood guard: a person clicks a few times a second; a script sending hundreds gets dropped, then cut off.
    const limit = new RateLimit(20, 40);
    const send = (m: ServerMessage) => {
      if (ws.isOpen()) ws.send(JSON.stringify(m));
    };
    const fail = (message: string | null) => {
      if (message) send({ t: 'error', message });
    };

    const handle = (data: string) => {
      const m = parseClientMessage(data);
      if (!m) return fail('Bad message.');
      // D271: a page that only wants news (friends, invites, one place at a time, counts), not a table
      if (m.t === 'watch') {
        if (room || watcher) return fail('Already connected.');
        if (m.protocol !== PROTOCOL_VERSION) return fail('Version mismatch: refresh the page.');
        if (!Presence.validDevice(m.device)) return fail('Bad watch.');
        const account = accounts.session(readCookie({ headers }, COOKIE)) ?? accounts.session(m.session);
        watcher = {
          accountId: account?.id ?? null,
          device: m.device,
          where: m.where,
          region: isRegion(m.region) ? m.region : 'eu',
          visitor: m.visitor,
          send,
        };
        watchers.add(watcher);
        watchTimer();
        return;
      }
      if (m.t === 'here') return void (watcher && watchers.here(watcher, true));
      if (watcher) return fail('This connection only watches.');
      if (m.t === 'hello') {
        if (m.protocol !== PROTOCOL_VERSION) return fail('Version mismatch: refresh the page.');
        if (room) return fail('Already at a table.');
        let target: Room | null;
        const wantsLan =
          m.room === undefined ||
          m.room === null ||
          (m.room !== 'new' && m.room !== 'quick' && normaliseCode(m.room) === LAN_CODE);
        if (config.public && wantsLan) {
          // on the internet a shared "LAN" table would let strangers wander in
          send({ t: 'noRoom', message: 'Create a new table, or ask your friend for their table code.' });
          return ws.close();
        }
        if (m.room === undefined || m.room === null) target = rooms.lan();
        else if (m.room.startsWith('discord:')) {
          // a Discord Activity: everyone who launched it together gets the same table
          const instance = m.room.slice(8);
          const made = /^[\w-]{1,100}$/.test(instance) ? rooms.forInstance(instance) : null;
          if (!made) {
            send({
              t: 'noRoom',
              message: 'Could not open a table for this activity. Try launching it again.',
            });
            return ws.close();
          }
          target = made.room;
        } else if (m.room === 'quick') {
          // Quick play (D273): a waiting or just-started Quick table, else a new one (counted like a new table)
          const who = accounts.session(readCookie({ headers }, COOKIE)) ?? accounts.session(m.session);
          const found = rooms.quick();
          if (found?.made && !creations.take(who ? `account:${who.id}` : ip)) {
            rooms.drop(found.code);
            send({
              t: 'noRoom',
              message: 'Too many new tables from your connection. Wait a minute and try again.',
            });
            return ws.close();
          }
          if (!found) {
            send({ t: 'noRoom', message: 'The server is full right now. Try again in a little while.' });
            return ws.close();
          }
          target = found.room;
        } else if (m.room === 'new') {
          // signed in: counted per account (Discord players all share Discord's addresses, D249)
          const who = accounts.session(readCookie({ headers }, COOKIE)) ?? accounts.session(m.session);
          if (!creations.take(who ? `account:${who.id}` : ip)) {
            send({
              t: 'noRoom',
              message: 'Too many new tables from your connection. Wait a minute and try again.',
            });
            return ws.close();
          }
          const made = rooms.create();
          if (!made) {
            send({ t: 'noRoom', message: 'The server is full right now. Try again in a little while.' });
            return ws.close();
          }
          target = made.room;
        } else {
          // guessing codes to wander into other people's tables (security check D263): a few wrong codes are a
          // typo; dozens are a script, and each wrong guess opens a new connection, so they are counted here
          if (wrongCodes.full(ip)) {
            send({
              t: 'noRoom',
              message: 'Too many wrong table codes. Wait a few minutes and check the code.',
            });
            return ws.close();
          }
          const code = normaliseCode(m.room);
          target = code === null ? null : code === LAN_CODE ? rooms.lan() : rooms.get(code);
          if (!target) {
            wrongCodes.take(ip);
            send({ t: 'noRoom', message: 'No table with that code. Check the code, or create a new table.' });
            return ws.close();
          }
        }
        room = target;
        // The client's id is a secret reconnect token. Everyone else only ever sees a one-way fingerprint of it, so
        // nobody can copy another player's id from the lobby and reconnect as them (security pass 2026-12-01).
        const token = String(m.clientId ?? '');
        if (token.length < 8) return fail('Bad hello.');
        // signed in: the account's (already checked) name; otherwise whatever they typed, checked here
        const account = accounts.session(readCookie({ headers }, COOKIE)) ?? accounts.session(m.session);
        // signed in, you are your account on any device; otherwise this tab's token
        clientId = account ? accountSeatId(account.id) : publicId(token);
        const name = account ? account.name : cleanName(String(m.name ?? ''));
        // one place at a time (D252): this account may already be playing in another window or in Discord
        if (account && !presence.mayPlay(account.id, m.device, m.platform ?? 'web')) {
          send({
            t: 'noRoom',
            message: 'You are playing Webtan somewhere else. Choose Play here in this window first.',
          });
          return ws.close();
        }
        if (account)
          detach = presence.attach(account.id, m.device, () => {
            send({
              t: 'noRoom',
              message: 'You opened Webtan somewhere else, so this window stopped playing.',
            });
            ws.close();
          });
        if (target.isRemoved(clientId)) {
          send({ t: 'noRoom', message: 'The host removed you from this table.' });
          return ws.close();
        }
        if (!target.canJoin(clientId, account?.id)) {
          send({ t: 'noRoom', message: 'That table is full, or not open to you.' });
          return ws.close();
        }
        room.join({
          id: clientId,
          name,
          connected: true,
          send,
          eventCursor: 0,
          close: () => ws.close(),
          ...(account ? { profile: account.friendCode, accountId: account.id } : {}),
          ...(m.platform ? { platform: m.platform } : {}),
          ...(m.phone ? { phone: true } : {}),
        });
        // friends can see which table you're at (not the LAN table: that one has no code to join with)
        accountId = account?.id ?? null;
        if (accountId && room.code !== LAN_CODE) friends.atTable(accountId, room.code);
        // Quick play: straight into a seat (an open one, or a bot's in a game just started)
        if (m.room === 'quick') {
          const why = room.quickSeat(clientId);
          if (why) send({ t: 'error', message: why });
        }
        rooms.touch(room.code);
        console.log(`${name} joined table ${room.code}`);
        return;
      }
      if (!clientId || !room) return fail('Say hello first.');
      switch (m.t) {
        case 'sit':
          return fail(room.sit(clientId, m.seat));
        case 'stand':
          return fail(room.stand(clientId));
        case 'color':
          return fail(room.setColor(clientId, m.color));
        case 'setSeat':
          return fail(room.setSeat(clientId, m.seat, m.kind));
        case 'botLevel':
          return fail(room.setBotLevel(clientId, m.seat, m.level));
        case 'options':
          return fail(room.setOptions(clientId, m.options));
        case 'start':
          return fail(room.start(clientId));
        case 'remove':
          return fail(room.remove(clientId, m.clientId));
        case 'backToLobby':
          return fail(room.backToLobby(clientId));
        case 'pause':
          return fail(room.pause(clientId, m.do));
        case 'chat':
          return fail(room.chat(clientId, m.phrase));
        case 'emote':
          return fail(room.emote(clientId, m.emote));
        case 'action':
          return fail(room.act(clientId, m.action));
        case 'entropy':
          return void room.setEntropy(clientId, m.value);
        case 'back':
          return void room.back(clientId);
        case 'getLog':
          {
            const log = room.publicLog();
            if (log) send({ t: 'log', log });
          }
          return;
      }
    };

    return {
      message(data) {
        const verdict = limit.take();
        if (verdict === 'drop') return;
        if (verdict === 'kick') {
          fail('Too many messages: disconnected.');
          ws.close(1008, 'flood');
          return;
        }
        try {
          handle(data);
        } catch (e) {
          // Never let one bad message take the table down.
          console.error('Error handling message:', e);
          fail('The server hit an error doing that (it has been logged).');
        }
      },
      closed() {
        uncount();
        detach?.();
        if (watcher) {
          watchers.remove(watcher);
          watchTimer();
        }
        if (clientId && room) {
          room.leave(clientId, send);
          if (accountId) friends.atTable(accountId, null);
          rooms.touch(room.code);
        }
      },
    };
  }

  /** Before the server stops: the tables as they are (written by the caller), and every game log written. */
  function shutdown(): { rooms: string; logsWritten: Promise<unknown> } {
    closing = true;
    if (watchTick) clearInterval(watchTick);
    return { rooms: rooms.saveJson(), logsWritten: flushLogs() };
  }

  return { http, connect, shutdown, accounts, rooms, ROOMS_FILE };
}

export type App = ReturnType<typeof createApp>;
