/**
 * Webtan on Cloudflare (D245). The Worker only forwards: every game request goes to one Durable Object, the hub,
 * which runs the same server core as the home server (apps/server/src/app.ts) on its own SQLite.
 */
import { DurableObject } from 'cloudflare:workers';
import { createApp, stripProxy, type App } from '@webtan/server/app';
import { durableDb } from '@webtan/server/db';
import { sqlFiles } from '@webtan/server/files';
import { readConfig } from '@webtan/server/hosting';
import { fromFetch, Collector } from './http';

export interface Env {
  HUB: DurableObjectNamespace<Hub>;
  ASSETS: Fetcher;
  [key: string]: unknown;
}

/** Only the plain-text settings and secrets (bindings are objects). */
function settings(env: Env): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) if (typeof v === 'string') out[k] = v;
  return out;
}

/** Biggest game message we accept (as the home server: 64 KB is far more than any real one). */
const MAX_MESSAGE = 64 * 1024;

export class Hub extends DurableObject<Env> {
  private app: App;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const vars = settings(env);
    const db = durableDb(ctx.storage.sql, (fn) => ctx.storage.transactionSync(fn));
    this.app = createApp({
      env: vars,
      config: readConfig(vars),
      db,
      files: sqlFiles(db),
      every: (ms, fn) => void setInterval(fn, ms),
      // writes are budgeted on the free plan: a running table's save and log at most every 30 s (D245)
      saveEveryMs: 30_000,
    });
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = stripProxy(url.pathname);
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    if (path === '/ws') {
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
        return new Response('Expected a WebSocket', { status: 426 });
      const pair = new WebSocketPair();
      const [client, server] = [pair[0], pair[1]];
      server.accept();
      let open = true;
      const on = this.app.connect(
        {
          send: (t) => server.send(t),
          close: (code, reason) => {
            open = false;
            server.close(code ?? 1000, reason);
          },
          isOpen: () => open && server.readyState === WebSocket.OPEN,
        },
        ip,
        Object.fromEntries(request.headers),
      );
      server.addEventListener('message', (e) => {
        const text = typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data);
        if (text.length > MAX_MESSAGE) return server.close(1009, 'too big');
        on.message(text);
      });
      const closed = () => {
        if (!open) return on.closed();
        open = false;
        on.closed();
      };
      server.addEventListener('close', closed);
      server.addEventListener('error', closed);
      return new Response(null, { status: 101, webSocket: client });
    }
    const res = new Collector();
    try {
      const handled = await this.app.http(fromFetch(request, path + url.search), res, ip);
      return handled ? res.response() : new Response('Not found', { status: 404 });
    } catch (e) {
      console.error('Request failed:', e);
      return new Response('Server error', { status: 500 });
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = stripProxy(new URL(request.url).pathname);
    if (path === '/ws' || path === '/healthz' || path.startsWith('/api/'))
      return env.HUB.get(env.HUB.idFromName('hub')).fetch(request);
    // Discord's proxy may keep its /.proxy prefix on page and file requests too
    if (path !== new URL(request.url).pathname) {
      const u = new URL(request.url);
      u.pathname = path;
      return env.ASSETS.fetch(new Request(u, request));
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
