import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BugReports, bugFrom, webhookText } from './bugReports';

const me = { id: 'acc1', name: 'Sam', friendCode: 'ABCD1234' } as never;

describe('bug reports (BETA.md 4, D179)', () => {
  it('keeps the report and the log; the name is shown only if the player agreed', () => {
    const b = bugFrom(
      { text: 'the robber vanished', log: { actions: [] }, platform: 'discord', phone: true },
      'iPhone Mobile Safari/1',
      me,
      1,
      'abcdef0123',
    )!;
    expect(b).toMatchObject({
      id: 'abcdef0123',
      status: 'new',
      platform: 'discord',
      phone: true,
      contact: false,
    });
    expect(b.log).toEqual({ actions: [] });
    expect(webhookText(b)).not.toContain('Sam');
    const c = bugFrom({ text: 'x', contact: true }, '', me)!;
    expect(webhookText(c)).toContain('from Sam');
    expect(bugFrom({ text: 'x', contact: true }, '', null)!.contact).toBe(false); // no account, no contact
    expect(bugFrom({ text: '   ' }, '', null)).toBeNull();
  });

  it('stores one file per report, posts to the webhook without pings, and tracks status', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bugs-'));
    const posts: unknown[] = [];
    const bugs = new BugReports(dir, 'https://discord.com/api/webhooks/1/x', async (_u, body) =>
      posts.push(body),
    );
    const b = bugFrom({ text: 'stuck card' }, '', null, 5, '0123456789')!;
    bugs.add(b);
    expect(JSON.parse(readFileSync(join(dir, 'bugs', '0123456789.json'), 'utf8')).text).toBe('stuck card');
    expect(posts[0]).toMatchObject({ allowed_mentions: { parse: [] } });
    expect(bugs.setStatus('0123456789', 'fixed')).toBeNull();
    expect(bugs.list()[0]).toMatchObject({ status: 'fixed' });
    expect(bugs.list()[0]).not.toHaveProperty('log');
    expect(bugs.setStatus('0123456789', 'banana')).toMatch(/Unknown/);
    expect(bugs.setStatus('../../etc', 'fixed')).toMatch(/No such/);
  });

  it('a fixed report from a signed-in player earns them Bug Hunter; an anonymous one earns nobody (D185)', () => {
    const bugs = new BugReports(mkdtempSync(join(tmpdir(), 'bugs-')), null);
    const fixed: string[] = [];
    bugs.onFixed = (b) => fixed.push(b.account!.id);
    bugs.add(bugFrom({ text: 'a' }, '', me, 1, 'aaaaaaaaaa')!);
    bugs.add(bugFrom({ text: 'b' }, '', null, 1, 'bbbbbbbbbb')!);
    bugs.setStatus('aaaaaaaaaa', 'confirmed');
    expect(fixed).toEqual([]);
    bugs.setStatus('aaaaaaaaaa', 'fixed');
    bugs.setStatus('bbbbbbbbbb', 'fixed');
    expect(fixed).toEqual(['acc1']);
  });

  it('ignores a webhook address that is not Discord', () => {
    const posts: unknown[] = [];
    const bugs = new BugReports(
      mkdtempSync(join(tmpdir(), 'bugs-')),
      'https://evil.example/x',
      async (_u, b) => posts.push(b),
    );
    bugs.add(bugFrom({ text: 'x' }, '', null)!);
    expect(posts).toHaveLength(0);
  });
});

describe('player text in Discord posts (security check D263)', () => {
  it('shows exactly what was typed: no headings, disguised links or pings', async () => {
    const { quotePlain } = await import('./bugReports');
    const q = quotePlain('# Official\n[Claim reward](https://evil.example) @everyone', 500);
    const bs = String.fromCharCode(92); // one backslash, written out so it can't be lost in editing
    expect(q).toBe(
      `> ${bs}# Official\n> ${bs}[Claim reward${bs}]${bs}(https${bs}://evil.example${bs}) ${bs}@everyone`,
    );
    expect(quotePlain('x'.repeat(10), 4)).toBe('> xxxx...');
  });
});
