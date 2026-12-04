/**
 * Webtan server. Serves the built web client and hosts game tables over WebSockets: the local-network table
 * (code "LAN") and any number of tables with join codes (rooms.ts).
 *
 *   pnpm host            (builds the web app, then starts this on port 8787)
 *   PORT=9000 pnpm host  (another port)
 *
 * Other computers on the same network open http://<this computer's IP>:8787
 * On the internet, see hosting.ts for the settings (PUBLIC, TRUST_PROXY, LOG_DIR, LOG_KEEP_DAYS) and docs/DEPLOY.md.
 */
import { BugReports } from './bugReports';
import { handleClientError } from './clientErrors';
import { compressed, pickEncoding } from './compress';
import { PlayCounts, handlePlayCount } from './playCounts';
import { Reports, lopsidedTrades, readOwners } from './accounts/reports';
import { applyResult, assessGame, emptyProgress, levelOf, type Progress } from '@webtan/protocol/progress';
import { startDiscordBot } from './discordBot/wire';
import { Matchmaker } from './ranked/queue';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFile,
  writeFileSync,
} from 'node:fs';
import { rename as renameAsync, writeFile as writeFileAsync } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import type { GameLog } from '@webtan/engine';
import {
  CUP_FINALIST_WINS,
  CUP_MAX_WINS,
  PROTOCOL_VERSION,
  checkText,
  weeklyCup,
  type ServerMessage,
} from '@webtan/protocol';
import type { Room } from './room';
import { LAN_CODE, Rooms, accountSeatId, normaliseCode, publicId, type SavedRooms } from './rooms';
import { PerKeyLimit, RateLimit } from './rateLimit';
import { fromNode, type HttpReq } from './http';
import { parseClientMessage } from './validate';
import { siteFile, clientIp, fileHeaders, pruneLogs, readConfig } from './hosting';
import { RankedStore } from './ranked/store';
import { CupStore } from './cup/store';
import { CommunityMaps } from './maps/community';
import { ReliabilityStore } from './reliability/store';
import { AccountStore } from './accounts/store';
import { AccountApi, COOKIE, readCookie, readJson, siteOf } from './accounts/api';
import { DiscordAuth, readDiscordConfig } from './accounts/discord';
import { Friends } from './accounts/friends';
import { Activity } from './activity';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..', '..');
const dist = join(root, 'apps', 'web', 'dist');
const config = readConfig(process.env);
const logDir = config.logDir ?? join(root, 'logs');
const dataDir = config.dataDir ?? join(root, 'data');
mkdirSync(dataDir, { recursive: true });
// browser tests start from an empty accounts database every run
if (process.env.E2E_FRESH === '1')
  for (const f of ['accounts.db', 'accounts.db-wal', 'accounts.db-shm'])
    rmSync(join(dataDir, f), { force: true });
const accounts = new AccountStore(join(dataDir, 'accounts.db'));
setInterval(() => accounts.sweep(), 3_600_000).unref();
// a copy of every account each day, the last 14 kept, in <data>/backups (D138)
const backupAccounts = () => {
  try {
    accounts.backup(join(dataDir, 'backups'));
  } catch (e) {
    console.error('Account backup failed:', e);
  }
};
backupAccounts();
setInterval(backupAccounts, 86_400_000).unref();
const api = new AccountApi();
const discord = new DiscordAuth(
  readDiscordConfig(process.env),
  accounts,
  (raw) => cleanName(raw),
  undefined,
  (req) => siteOf(req, config.trustProxy, config.publicOrigin).origin,
);
const friends = new Friends(accounts.db);
const activity = new Activity();
const port = Number(process.env.PORT ?? 8787);

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json',
  '.m4a': 'audio/mp4',
  '.webm': 'audio/webm',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

/** Paths through Discord's proxy may keep its "/.proxy" prefix; the game is the same either way. */
function stripProxy(url: string | undefined): string {
  const u = url ?? '/';
  return u.startsWith('/.proxy/') ? u.slice(7) : u;
}

const server = createServer((nodeReq, res) => {
  const req = fromNode(nodeReq, stripProxy(nodeReq.url));
  const ip = clientIp(nodeReq.socket.remoteAddress, req.headers['x-forwarded-for'], config.trustProxy);
  // where the Discord server's channels are, for links in Settings > Help (D244)
  if (req.method === 'GET' && req.url === '/api/community') {
    const ids = discordBot?.bot.ids();
    const channel = (key: string) =>
      ids?.channels[key] ? `https://discord.com/channels/${ids.guildId}/${ids.channels[key]}` : null;
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ knownIssues: channel('knownIssues'), bugReports: channel('bugReports') }));
    return;
  }
  if (req.method === 'GET' && req.url === '/api/tables') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ tables: rooms.openTables() }));
    return;
  }
  handleClientError(req, res, ip, logDir, () => readJson(req))
    .then((handled) => handled || handlePlayCount(req, res, ip, playCounts, () => readJson(req)))
    .then((handled) => handled || (discordBot?.interactions?.handle(req, res) ?? false))
    .then((handled) => handled || discord.handle(req, res, ip, () => readJson(req)))
    .then((handled) =>
      handled
        ? true
        : api.handle(req, res, {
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
            rankedMinGames: process.env.RANKED_MIN_GAMES ? Number(process.env.RANKED_MIN_GAMES) : undefined,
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
          }),
    )
    .then((handled) => {
      if (!handled) serveFile(req, res);
    })
    .catch(() => {
      if (!res.headersSent) res.writeHead(500).end();
    });
});

function serveFile(req: HttpReq, res: ServerResponse) {
  if (!existsSync(dist)) {
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('The web app has not been built. Run "pnpm host" (it builds first).');
    return;
  }
  const url = new URL(req.url ?? '/', 'http://x');
  // for the host's health checks and uptime monitors
  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, protocol: PROTOCOL_VERSION, tables: rooms.size }));
    return;
  }
  let file = siteFile(dist, url.pathname);
  if (!file) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
  const headers = fileHeaders(url.pathname, TYPES[extname(file)] ?? 'application/octet-stream');
  const encoding = pickEncoding(req.headers['accept-encoding'] as string | undefined);
  const body = compressed(file, encoding);
  if (body) {
    res.writeHead(200, {
      ...headers,
      'content-encoding': encoding!,
      vary: 'accept-encoding',
      'content-length': body.length,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }
  res.writeHead(200, { ...headers, vary: 'accept-encoding' });
  createReadStream(file).pipe(res);
}

// Game logs are saved after every action, so a bug in an online game can always be replayed.
mkdirSync(logDir, { recursive: true });
pruneLogs(logDir, config.logKeepDays);
setInterval(() => pruneLogs(logDir, config.logKeepDays), 86_400_000).unref();
// bug reports go the same way, counted from their last change (the privacy page promises it; D242)
const pruneBugs = () => pruneLogs(join(dataDir, 'bugs'), config.logKeepDays);
pruneBugs();
setInterval(pruneBugs, 86_400_000).unref();
// One file per game: lan-<server start time>-game<N>.json (the theatre can open any of them).
const runStamp = new Date().toISOString().replace(/[:.]/g, '-');
let pending: { log: GameLog; file: string } | null = null;
let writing = false;
function saveLog(code: string, log: GameLog, gameId: number) {
  pending = { log, file: join(logDir, `${code.toLowerCase()}-${runStamp}-game${gameId}.json`) };
  flush();
}
function flush() {
  if (writing || !pending) return;
  writing = true;
  const { log, file } = pending;
  pending = null;
  writeFile(file, JSON.stringify(log), () => {
    writing = false;
    flush();
  });
}

const ranked = new RankedStore(accounts.db);
const cups = new CupStore(accounts.db);
const communityMaps = new CommunityMaps(accounts.db);
const reliability = new ReliabilityStore(accounts.db);
const playCounts = new PlayCounts(accounts.db);
const reports = new Reports(accounts.db);
const owners = readOwners(process.env.OWNER_FRIEND_CODES);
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
setInterval(() => matchmaker.tick(Date.now()), 2_000).unref();
// The weekly cup's own queue (D219): players meet others on a similar run (wins count like rating points), and
// the table plays the cup of the week it was made in.
const cupQueue = new Matchmaker((ids) => {
  const made = rooms.create();
  if (!made) return null;
  made.room.reserve(ids, weeklyCup(Date.now()));
  return made.code;
});
setInterval(() => cupQueue.tick(Date.now()), 2_000).unref();
const CUP_STEP = 200;
// Running tables survive a restart or deploy (RELEASE_PLAN 1.3, D159): written every few seconds and at
// shutdown, read back at start-up; players reconnect to their own seats.
// bug reports (D179): files in data/bugs; a summary to Discord when the owner set BUG_WEBHOOK_URL
const bugs = new BugReports(dataDir, process.env.BUG_WEBHOOK_URL?.trim() || null);
bugs.onFixed = (b) => {
  if (b.account && accounts.get(b.account.id)) accounts.grant(b.account.id, 'bugHunter', `bug ${b.id}`);
};
// the Webtan bot (D237): bug posts, roles, patch notes and slash commands, when the owner gave it a token
const discordBot = startDiscordBot(process.env, {
  dataDir,
  accounts,
  owners,
  bugs,
  profileOf: (a) => {
    const p = (accounts.serverProgress(a.id) as Progress | null) ?? emptyProgress();
    const r = ranked.get(a.id);
    return `**${a.name}**: level ${levelOf(p.xp).level}, ${p.stats.played} games, ${p.stats.wins} wins${r.games ? `; ranked rating ${Math.round(r.rating)} over ${r.games} games` : ''}.`;
  },
});
const roomsFile = join(dataDir, 'rooms.json');
if (process.env.E2E_FRESH === '1') rmSync(roomsFile, { force: true });
function saveRooms() {
  try {
    writeFileSync(roomsFile + '.tmp', rooms.saveJson());
    renameSync(roomsFile + '.tmp', roomsFile);
  } catch (e) {
    console.error('Could not save tables:', e);
  }
}
/** The every-5-seconds save writes in the background, one at a time, and skips when nothing changed (D186). */
let saving = false;
let closing = false;
let lastSaved = '';
function saveRoomsSoon() {
  if (saving) return;
  const t0 = performance.now();
  const json = rooms.saveJson();
  const ms = performance.now() - t0;
  if (ms > 200)
    console.warn(`Saving tables took ${Math.round(ms)} ms (${Math.round(json.length / 1024)} KB)`);
  const body = json.replace(/"savedAt":\d+,/, '');
  if (body === lastSaved) return;
  saving = true;
  // its own temporary file, and never renamed over the final save at shutdown
  writeFileAsync(roomsFile + '.bg.tmp', json)
    .then(() => (closing ? undefined : renameAsync(roomsFile + '.bg.tmp', roomsFile)))
    .then(
      () => void (lastSaved = body),
      (e: unknown) => console.error('Could not save tables:', e),
    )
    .finally(() => (saving = false));
}
try {
  if (existsSync(roomsFile)) {
    const back = rooms.restore(JSON.parse(readFileSync(roomsFile, 'utf8')) as SavedRooms);
    if (back) console.log(`Restored ${back} table${back === 1 ? '' : 's'} from before the restart.`);
  }
} catch (e) {
  console.error('Could not restore tables:', e);
}
setInterval(saveRoomsSoon, 5_000).unref();

// 64 KB is far more than any real message; anything bigger is junk or an attack.
// Discord's proxy may pass its "/.proxy" prefix through (docs/DISCORD.md): the same table either way
const wss = new WebSocketServer({
  server,
  maxPayload: 64 * 1024,
  verifyClient: ({ req }: { req: IncomingMessage }) => stripProxy(req.url) === '/ws',
});

/** Per-address limits: concurrent connections, and how fast one address may open new tables. */
// connections from one address; raised only for a local load test (pnpm load-test)
const MAX_CONNECTIONS_PER_IP = Number(process.env.CONNECTIONS_PER_IP ?? 24);
const connectionsByIp = new Map<string, number>();
// new tables per minute from one address; raised only for a local load test (pnpm load-test)
const creations = new PerKeyLimit(Number(process.env.TABLES_PER_MINUTE ?? 5), 60_000);

/** Names: no control or invisible/direction characters, trimmed, at most 20. */
function cleanName(raw: string): string {
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point
  const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g;
  const name = raw.replace(CONTROL, '').trim().slice(0, 20);
  // others will see this name: anything rude or posing as staff becomes plain "Player" (moderation.ts)
  return name && !checkText(name, 'name') ? name : 'Player';
}

wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
  // A bad frame (too big, malformed) raises an error on this socket. Unhandled, it would crash the whole server and
  // every table with it (found by running cheat-smoke against the container, 2026-12-01): drop only this connection.
  ws.on('error', () => ws.terminate());
  const ip = clientIp(req.socket.remoteAddress, req.headers['x-forwarded-for'], config.trustProxy);
  const open = (connectionsByIp.get(ip) ?? 0) + 1;
  connectionsByIp.set(ip, open);
  ws.on('close', () => {
    const left = (connectionsByIp.get(ip) ?? 1) - 1;
    if (left <= 0) connectionsByIp.delete(ip);
    else connectionsByIp.set(ip, left);
  });
  if (open > MAX_CONNECTIONS_PER_IP) {
    ws.close(1008, 'too many connections');
    return;
  }
  let clientId: string | null = null;
  let accountId: string | null = null;
  let room: Room | null = null;
  // Flood guard: a person clicks a few times a second; a script sending hundreds gets dropped, then cut off.
  const limit = new RateLimit(20, 40);
  const send = (m: ServerMessage) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
  };
  const fail = (message: string | null) => {
    if (message) send({ t: 'error', message });
  };

  ws.on('message', (data) => {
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
  });

  const handle = (data: unknown) => {
    const m = parseClientMessage(String(data));
    if (!m) return fail('Bad message.');
    if (m.t === 'hello') {
      if (m.protocol !== PROTOCOL_VERSION) return fail('Version mismatch: refresh the page.');
      if (room) return fail('Already at a table.');
      let target: Room | null;
      const wantsLan =
        m.room === undefined || m.room === null || (m.room !== 'new' && normaliseCode(m.room) === LAN_CODE);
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
          send({ t: 'noRoom', message: 'Could not open a table for this activity. Try launching it again.' });
          return ws.close();
        }
        target = made.room;
      } else if (m.room === 'new') {
        if (!creations.take(ip)) {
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
        const code = normaliseCode(m.room);
        target = code === null ? null : code === LAN_CODE ? rooms.lan() : rooms.get(code);
        if (!target) {
          send({ t: 'noRoom', message: 'No table with that code. Check the code, or create a new table.' });
          return ws.close();
        }
      }
      room = target;
      // The client's id is a secret reconnect token. Everyone else only ever sees a one-way fingerprint of it, so
      // nobody can copy another player's id from the lobby and reconnect as them (security pass 2026-12-01).
      const token = String(m.clientId ?? '');
      if (token.length < 8) return fail('Bad hello.');
      // printable characters only, trimmed, at most 20
      // signed in: the account's (already checked) name; otherwise whatever they typed, checked here
      const account = accounts.session(readCookie(req, COOKIE)) ?? accounts.session(m.session);
      // signed in, you are your account on any device; otherwise this tab's token
      clientId = account ? accountSeatId(account.id) : publicId(token);
      const name = account ? account.name : cleanName(String(m.name ?? ''));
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

  ws.on('close', () => {
    if (clientId && room) {
      room.leave(clientId, send);
      if (accountId) friends.atTable(accountId, null);
      rooms.touch(room.code);
    }
  });
});

server.listen(port, '0.0.0.0', () => {
  // Virtual adapters (VirtualBox, Hyper-V/WSL, VPNs) also have addresses; show the real Wi-Fi/Ethernet first.
  const virtual = /virtual|vbox|vethernet|wsl|hyper-v|tailscale|zerotier|vpn|vmware|docker|loopback/i;
  const addrs = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i) => ({ name, ip: i.address })),
  );
  // 192.168.56.x is the VirtualBox host-only network, even when Windows calls the adapter "Ethernet".
  const isVirtual = (a: { name: string; ip: string }) =>
    virtual.test(a.name) || a.ip.startsWith('192.168.56.');
  const likely = addrs.filter((a) => !isVirtual(a));
  const other = addrs.filter(isVirtual);
  console.log('\nWebtan server is running.');
  console.log(`  On this computer:   http://localhost:${port}`);
  for (const a of likely)
    console.log(`  Other computers:    http://${a.ip}:${port}   <- try this one (${a.name})`);
  for (const a of other) console.log(`  (also)              http://${a.ip}:${port}   (${a.name})`);
  console.log(`\nGame logs are saved in ${logDir}`);
  console.log('Press Ctrl+C to stop.\n');
});

/** A host stopping or redeploying the server sends SIGTERM: finish writing game logs, then go. */
function shutdown() {
  closing = true;
  saveRooms();
  for (const c of wss.clients) c.close(1012, 'Server restarting');
  const started = Date.now();
  const wait = () => {
    if ((!writing && !pending) || Date.now() - started > 5000) process.exit(0);
    setTimeout(wait, 50);
  };
  wait();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
