import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { BugReport } from '../bugReports';
import { Interactions, publicKeyFrom, signedByDiscord } from './interactions';

const pair = generateKeyPairSync('ed25519');
const hex = pair.publicKey.export({ format: 'der', type: 'spki' }).subarray(12).toString('hex');
const key = publicKeyFrom(hex)!;

function setup() {
  const reports = new Map<string, BugReport>();
  const owner = { id: 'acc-owner', name: 'Ri', friendCode: 'OWNER123' } as never;
  const it = new Interactions({
    key,
    bugs: {
      get: (id) => reports.get(id) ?? null,
      add: (b) => void reports.set(b.id, b),
      setStatus: (id, status) => {
        const b = reports.get(id);
        if (!b) return 'No such report.';
        b.status = status as never;
        return null;
      },
    },
    accounts: { linkedAccount: (d) => (d === 'u-owner' ? owner : null) },
    owners: new Set(['OWNER123']),
    teamRole: () => 'r-team',
    threadOf: (id) => (id === 'aaaaaaaaaa' ? { guild: 'g1', thread: 't1' } : null),
    profileOf: (a) => `card of ${a.name}`,
    link: (d, code) => `link ${d} ${code}`,
  });
  return { it, reports };
}
const user = (id: string, roles: string[] = []) => ({ member: { user: { id, username: id }, roles } });
const reply = (r: unknown) => (r as { data: { content: string; flags: number } }).data;

describe("the bot's slash commands (BETA.md 4b, D237)", () => {
  it("only requests signed with Discord's key are believed", () => {
    const body = Buffer.from('{"type":1}');
    const sig = sign(null, Buffer.concat([Buffer.from('123'), body]), pair.privateKey).toString('hex');
    expect(signedByDiscord(key, sig, '123', body)).toBe(true);
    expect(signedByDiscord(key, sig, '124', body)).toBe(false);
    expect(signedByDiscord(key, sig, '123', Buffer.from('{"type":2}'))).toBe(false);
    expect(signedByDiscord(key, 'zz', '123', body)).toBe(false);
    expect(publicKeyFrom('not a key')).toBeNull();
  });

  it('answers the check Discord makes when the address is saved', () => {
    expect(setup().it.answer({ type: 1 })).toEqual({ type: 1 });
  });

  it('/bug opens a form; sending it files a report that remembers who to tell', () => {
    const { it, reports } = setup();
    expect(it.answer({ type: 2, data: { name: 'bug' }, ...user('u1') })).toMatchObject({ type: 9 });
    const r = it.answer({
      type: 5,
      data: {
        custom_id: 'bug',
        components: [{ components: [{ custom_id: 'text', value: 'The robber went missing' }] }],
      },
      ...user('u1'),
    });
    const [b] = [...reports.values()];
    expect(b).toMatchObject({
      text: 'The robber went missing',
      platform: 'discord',
      discordUser: 'u1',
      account: null,
    });
    expect(reply(r).content).toContain(b!.id);
    expect(reply(r).flags).toBe(64); // only the reporter sees it
  });

  it('/status and /profile', () => {
    const { it, reports } = setup();
    reports.set('aaaaaaaaaa', { id: 'aaaaaaaaaa', status: 'confirmed' } as BugReport);
    const s = reply(
      it.answer({
        type: 2,
        data: { name: 'status', options: [{ name: 'report', value: 'AAAAAAAAAA' }] },
        ...user('u1'),
      }),
    );
    expect(s.content).toContain('confirmed');
    expect(s.content).toContain('a fix is being worked on'); // the meaning, not just the word (D248)
    expect(s.content).toContain('https://discord.com/channels/g1/t1');
    expect(
      reply(
        it.answer({
          type: 2,
          data: { name: 'status', options: [{ name: 'report', value: 'zz' }] },
          ...user('u1'),
        }),
      ).content,
    ).toMatch(/No report/);
    expect(reply(it.answer({ type: 2, data: { name: 'profile' }, ...user('u-owner') })).content).toBe(
      'card of Ri',
    );
    expect(reply(it.answer({ type: 2, data: { name: 'profile' }, ...user('u2') })).content).toMatch(
      /not linked/,
    );
  });

  it('/link passes who asked and the code', () => {
    const { it } = setup();
    const r = it.answer({
      type: 2,
      data: { name: 'link', options: [{ name: 'code', value: ' ab3k9m ' }] },
      ...user('u7'),
    });
    expect(reply(r).content).toBe('link u7 ab3k9m');
  });

  it('/mark is for the team only', () => {
    const { it, reports } = setup();
    reports.set('aaaaaaaaaa', { id: 'aaaaaaaaaa', status: 'new' } as BugReport);
    const mark = (u: ReturnType<typeof user>) =>
      reply(
        it.answer({
          type: 2,
          data: {
            name: 'mark',
            options: [
              { name: 'report', value: 'aaaaaaaaaa' },
              { name: 'status', value: 'fixed' },
            ],
          },
          ...u,
        }),
      ).content;
    expect(mark(user('u2'))).toMatch(/Only the team/);
    expect(reports.get('aaaaaaaaaa')!.status).toBe('new');
    expect(mark(user('u-owner'))).toContain('fixed');
    expect(mark(user('u3', ['r-team']))).toContain('fixed');
  });
});
