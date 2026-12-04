/**
 * Players' maps (custom matches item 10, D222): workshop islands players publish for everyone, kept in the
 * accounts database. Publishing is limited by level and to one a day (protocol publishing.ts); likes rank the
 * shelf; reports from REPORTS_TO_HIDE players hide a map by themselves, so nobody has to moderate it.
 *
 *   GET    /api/maps?sort=top|new      the shelf, plus what you may publish
 *   POST   /api/maps {name, draft}     publish
 *   DELETE /api/maps/:id               take your own map down (owners: any)
 *   POST   /api/maps/:id/like {on}     like or unlike
 *   POST   /api/maps/:id/report        report (once per player)
 */
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { draftProblems, parseDraft, type MapDraft } from '@webtan/engine';
import {
  PUBLISH_GAP_MS,
  REPORTS_TO_HIDE,
  checkText,
  publishBlock,
  publishSlots,
  type PublishStatus,
  type PublishedMap,
} from '@webtan/protocol';
import { levelOf } from '@webtan/protocol/progress';
import type { Account, AccountStore } from '../accounts/store';

interface Row {
  id: number;
  author: string;
  name: string;
  draft: string;
  tiles: number;
  created: number;
  likes: number;
  authorName: string;
  authorCode: string;
}

export class CommunityMaps {
  constructor(
    private db: DatabaseSync,
    private now: () => number = Date.now,
  ) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS community_maps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        author TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        draft TEXT NOT NULL,
        fingerprint TEXT NOT NULL,
        tiles INTEGER NOT NULL,
        created INTEGER NOT NULL,
        likes INTEGER NOT NULL DEFAULT 0,
        hidden INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS community_map_likes (
        map_id INTEGER NOT NULL REFERENCES community_maps(id) ON DELETE CASCADE,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        PRIMARY KEY (map_id, account_id)
      );
      CREATE TABLE IF NOT EXISTS community_map_reports (
        map_id INTEGER NOT NULL REFERENCES community_maps(id) ON DELETE CASCADE,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        PRIMARY KEY (map_id, account_id)
      );
    `);
  }

  /** What this player may publish (level from the server's own count of their games). */
  status(me: Account | null, level: number): PublishStatus {
    if (!me) return { signedIn: false, level: 0, slots: 0, used: 0, nextAt: 0 };
    const used = Number(
      (
        this.db
          .prepare('SELECT COUNT(*) AS n FROM community_maps WHERE author = ? AND hidden = 0')
          .get(me.id) as { n: number }
      ).n,
    );
    const last = this.db
      .prepare('SELECT MAX(created) AS t FROM community_maps WHERE author = ?')
      .get(me.id) as {
      t: number | null;
    };
    return {
      signedIn: true,
      level,
      slots: publishSlots(level),
      used,
      nextAt: last.t ? last.t + PUBLISH_GAP_MS : 0,
    };
  }

  /** Publishes a draft, or says why not. */
  publish(me: Account, level: number, name: unknown, raw: unknown): { id: number } | { error: string } {
    const block = publishBlock(this.status(me, level), this.now());
    if (block) return { error: block };
    const title = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
    if (title.length < 3 || title.length > 30) return { error: 'Give the island a name of 3 to 30 letters.' };
    if (checkText(title, 'name')) return { error: 'Please pick a different name for the island.' };
    const draft = parseDraft(raw);
    if (!draft) return { error: 'That is not a workshop island.' };
    const problems = draftProblems(draft);
    if (problems.length) return { error: problems[0]! };
    const clean: MapDraft = { name: title, tiles: [...draft.tiles].sort((a, b) => a.r - b.r || a.q - b.q) };
    const fingerprint = createHash('sha256').update(JSON.stringify(clean.tiles)).digest('hex');
    const twin = this.db
      .prepare('SELECT id FROM community_maps WHERE fingerprint = ? AND hidden = 0')
      .get(fingerprint) as { id: number } | undefined;
    if (twin) return { error: 'This exact island is already on the shelf.' };
    const r = this.db
      .prepare(
        'INSERT INTO community_maps (author, name, draft, fingerprint, tiles, created) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(me.id, title, JSON.stringify(clean), fingerprint, clean.tiles.length, this.now());
    return { id: Number(r.lastInsertRowid) };
  }

  list(me: Account | null, sort: 'top' | 'new', limit = 50): PublishedMap[] {
    const rows = this.db
      .prepare(
        `SELECT m.id, m.author, m.name, m.draft, m.tiles, m.created, m.likes,
                a.name AS authorName, a.friend_code AS authorCode
         FROM community_maps m JOIN accounts a ON a.id = m.author
         WHERE m.hidden = 0
         ORDER BY ${sort === 'new' ? 'm.created DESC' : 'm.likes DESC, m.created DESC'} LIMIT ?`,
      )
      .all(limit) as unknown as Row[];
    const liked = new Set(
      me
        ? (
            this.db.prepare('SELECT map_id FROM community_map_likes WHERE account_id = ?').all(me.id) as {
              map_id: number;
            }[]
          ).map((x) => x.map_id)
        : [],
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      author: r.authorName,
      authorCode: r.authorCode,
      tiles: r.tiles,
      likes: r.likes,
      liked: liked.has(r.id),
      mine: me?.id === r.author,
      created: r.created,
      draft: JSON.parse(r.draft) as PublishedMap['draft'],
    }));
  }

  like(me: Account, id: number, on: boolean): boolean {
    const exists = this.db.prepare('SELECT 1 FROM community_maps WHERE id = ? AND hidden = 0').get(id);
    if (!exists) return false;
    if (on) this.db.prepare('INSERT OR IGNORE INTO community_map_likes VALUES (?, ?)').run(id, me.id);
    else
      this.db.prepare('DELETE FROM community_map_likes WHERE map_id = ? AND account_id = ?').run(id, me.id);
    this.db
      .prepare(
        'UPDATE community_maps SET likes = (SELECT COUNT(*) FROM community_map_likes WHERE map_id = ?) WHERE id = ?',
      )
      .run(id, id);
    return true;
  }

  /** A report; the map is hidden once REPORTS_TO_HIDE different players have reported it. */
  report(me: Account, id: number): boolean {
    const m = this.db.prepare('SELECT author FROM community_maps WHERE id = ?').get(id) as
      { author: string } | undefined;
    if (!m || m.author === me.id) return false;
    this.db.prepare('INSERT OR IGNORE INTO community_map_reports VALUES (?, ?)').run(id, me.id);
    const n = (
      this.db.prepare('SELECT COUNT(*) AS n FROM community_map_reports WHERE map_id = ?').get(id) as {
        n: number;
      }
    ).n;
    if (n >= REPORTS_TO_HIDE) this.db.prepare('UPDATE community_maps SET hidden = 1 WHERE id = ?').run(id);
    return true;
  }

  remove(me: Account, id: number, owner: boolean): boolean {
    const r = owner
      ? this.db.prepare('DELETE FROM community_maps WHERE id = ?').run(id)
      : this.db.prepare('DELETE FROM community_maps WHERE id = ? AND author = ?').run(id, me.id);
    return Number(r.changes) > 0;
  }

  async handle(
    req: IncomingMessage,
    res: ServerResponse,
    ctx: {
      me: Account | null;
      store: AccountStore;
      owners: Set<string>;
      take: (key: string) => boolean;
      body: () => Promise<unknown>;
    },
  ): Promise<boolean> {
    const url = new URL(req.url ?? '/', 'http://x');
    if (url.pathname !== '/api/maps' && !url.pathname.startsWith('/api/maps/')) return false;
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
      return true;
    };
    const { me } = ctx;
    const level = () => {
      const p = me ? (ctx.store.serverProgress(me.id) as { xp?: number } | null) : null;
      return levelOf(p?.xp ?? 0).level;
    };
    if (url.pathname === '/api/maps') {
      if (req.method === 'GET') {
        if (!ctx.take(`maps:${me?.id ?? 'guest'}`)) return send(429, { error: 'Slow down a little.' });
        const sort = url.searchParams.get('sort') === 'new' ? 'new' : 'top';
        return send(200, { maps: this.list(me, sort), you: this.status(me, me ? level() : 0) });
      }
      if (req.method === 'POST') {
        if (!me) return send(401, { error: 'Sign in to publish your islands.' });
        if (!ctx.take(`publish:${me.id}`)) return send(429, { error: 'Slow down a little.' });
        const body = (await ctx.body()) as { name?: unknown; draft?: unknown } | null;
        const r = this.publish(me, level(), body?.name, body?.draft);
        return 'error' in r ? send(400, r) : send(200, r);
      }
      return send(405, { error: 'Not allowed.' });
    }
    const m = /^\/api\/maps\/(\d{1,9})(\/like|\/report)?$/.exec(url.pathname);
    if (!m) return send(404, { error: 'Not found.' });
    if (!me) return send(401, { error: 'Sign in first.' });
    if (!ctx.take(`mapvote:${me.id}`)) return send(429, { error: 'Slow down a little.' });
    const id = Number(m[1]);
    if (m[2] === '/like' && req.method === 'POST') {
      const body = (await ctx.body()) as { on?: unknown } | null;
      return this.like(me, id, body?.on !== false)
        ? send(200, { ok: true })
        : send(404, { error: 'No such map.' });
    }
    if (m[2] === '/report' && req.method === 'POST')
      return this.report(me, id) ? send(200, { ok: true }) : send(404, { error: 'No such map.' });
    if (!m[2] && req.method === 'DELETE')
      return this.remove(me, id, ctx.owners.has(me.friendCode))
        ? send(200, { ok: true })
        : send(404, { error: 'No such map of yours.' });
    return send(405, { error: 'Not allowed.' });
  }
}
