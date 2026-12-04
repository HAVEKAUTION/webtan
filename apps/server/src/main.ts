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
import { existsSync, mkdirSync, rmSync, statSync, createReadStream } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { WebSocketServer, type WebSocket } from 'ws';
import { createApp, stripProxy } from './app';
import { compressed, pickEncoding } from './compress';
import { nodeFiles } from './files';
import { siteFile, clientIp, fileHeaders, readConfig } from './hosting';
import { fromNode, type HttpReq } from './http';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..', '..');
const dist = join(root, 'apps', 'web', 'dist');
const config = readConfig(process.env);
const logDir = config.logDir ?? join(root, 'logs');
const dataDir = config.dataDir ?? join(root, 'data');
mkdirSync(dataDir, { recursive: true });
mkdirSync(logDir, { recursive: true });
// browser tests start from an empty accounts database every run
if (process.env.E2E_FRESH === '1')
  for (const f of ['accounts.db', 'accounts.db-wal', 'accounts.db-shm'])
    rmSync(join(dataDir, f), { force: true });
const files = nodeFiles(dataDir, logDir);
const app = createApp({
  env: process.env,
  config,
  db: new DatabaseSync(join(dataDir, 'accounts.db')),
  files,
  every: (ms, fn) => void setInterval(fn, ms).unref(),
  // the home server writes as it goes (its disk is free); Cloudflare budgets writes (D245)
  saveEveryMs: 0,
});
// a copy of every account each day, the last 14 kept, in <data>/backups (D138); Cloudflare keeps its own
const backupAccounts = () => {
  try {
    app.accounts.backup(join(dataDir, 'backups'));
  } catch (e) {
    console.error('Account backup failed:', e);
  }
};
backupAccounts();
setInterval(backupAccounts, 86_400_000).unref();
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

const server = createServer((nodeReq, res) => {
  const req = fromNode(nodeReq, stripProxy(nodeReq.url));
  const ip = clientIp(nodeReq.socket.remoteAddress, req.headers['x-forwarded-for'], config.trustProxy);
  app
    .http(req, res, ip)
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
  let file = siteFile(dist, url.pathname);
  if (!file) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
  const headers = fileHeaders(url.pathname, TYPES[extname(file)] ?? 'application/octet-stream');
  const encoding = pickEncoding(req.headers['accept-encoding']);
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

// 64 KB is far more than any real message; anything bigger is junk or an attack.
// Discord's proxy may pass its "/.proxy" prefix through (docs/DISCORD.md): the same table either way
const wss = new WebSocketServer({
  server,
  maxPayload: 64 * 1024,
  // WebSocket compression (D251): each game message is the whole view, nearly the same as the last, so one stream
  // per player that remembers earlier messages makes a game about 98% smaller (8.4 MB to 0.14 MB a player, measured
  // with lan-smoke). Cloudflare does this on its own. Tiny messages are sent as they are.
  perMessageDeflate: { threshold: 256 },
  verifyClient: ({ req }: { req: IncomingMessage }) => stripProxy(req.url) === '/ws',
});

wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
  // A bad frame (too big, malformed) raises an error on this socket. Unhandled, it would crash the whole server and
  // every table with it (found by running cheat-smoke against the container, 2026-12-01): drop only this connection.
  ws.on('error', () => ws.terminate());
  const ip = clientIp(req.socket.remoteAddress, req.headers['x-forwarded-for'], config.trustProxy);
  const on = app.connect(
    {
      send: (t) => ws.send(t),
      close: (code, reason) => ws.close(code, reason),
      isOpen: () => ws.readyState === ws.OPEN,
    },
    ip,
    req.headers,
  );
  ws.on('message', (data) => on.message(String(data)));
  ws.on('close', () => on.closed());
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

/** A host stopping or redeploying the server sends SIGTERM: save the tables, finish writing game logs, then go. */
function shutdown() {
  const { rooms, logsWritten } = app.shutdown();
  try {
    files.write(app.ROOMS_FILE, rooms);
  } catch (e) {
    console.error('Could not save tables:', e);
  }
  for (const c of wss.clients) c.close(1012, 'Server restarting');
  const timeout = new Promise((r) => setTimeout(r, 5000));
  void Promise.race([logsWritten, timeout]).then(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
