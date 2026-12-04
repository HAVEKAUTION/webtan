import { openDb } from '../sqlite';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AccountStore } from '../accounts/store';
import { bugFrom } from '../bugReports';
import { WebtanBot } from './bot';
import { FakeDiscord } from './fakeDiscord';
import { setupServer } from './setup';

async function world() {
  const fake = new FakeDiscord();
  const ids = await setupServer({ rest: fake, appId: 'app', kit: () => null, log: () => {}, previous: null });
  const dir = mkdtempSync(join(tmpdir(), 'webtan-bot-'));
  writeFileSync(join(dir, 'discord-server.json'), JSON.stringify(ids));
  const accounts = new AccountStore(openDb(join(dir, 'accounts.db')));
  const bot = new WebtanBot(fake, dir, accounts, new Set(), () => {});
  return { fake, ids, dir, accounts, bot };
}
const tagNames = (fake: FakeDiscord, forum: string, ids: string[]) =>
  ids.map(
    (id) =>
      (fake.channels.find((c) => c.id === forum)!.available_tags as { id: string; name: string }[]).find(
        (t) => t.id === id,
      )?.name,
  );

describe('the Webtan bot at work (BETA.md 4b, D237)', () => {
  it('a new report gets its own tagged post; when fixed, a reply, the fixed tag and a message to the reporter', async () => {
    const { fake, ids, bot } = await world();
    const b = bugFrom(
      { text: 'Cards vanished\nafter trading', platform: 'discord', phone: true },
      '',
      null,
      1,
      'abcdef0123',
    )!;
    b.discordUser = 'u-reporter';
    await bot.bugAdded(b);
    const thread = fake.channels.find((c) => c.type === 11)!;
    expect(thread.name).toBe('Cards vanished (abcdef0123)');
    expect(tagNames(fake, ids.channels.bugReports!, thread.applied_tags as string[])).toEqual([
      'new',
      'phone',
      'Discord',
    ]);
    expect(bot.threadOf('abcdef0123')).toEqual({ guild: 'g1', thread: thread.id });

    b.status = 'fixed';
    await bot.bugStatus(b);
    expect(fake.messages.some((m) => m.channel === thread.id && String(m.content).startsWith('Fixed'))).toBe(
      true,
    );
    expect(tagNames(fake, ids.channels.bugReports!, thread.applied_tags as string[])).toEqual([
      'phone',
      'Discord',
      'fixed',
    ]);
    expect(
      fake.messages.some((m) => m.channel === 'dm-u-reporter' && String(m.content).includes('abcdef0123')),
    ).toBe(true);
  });

  it('roles follow the game: rewards and the makers, given once, retried for people not in the server yet', async () => {
    const { fake, ids, accounts, dir } = await world();
    const tester = accounts.discordAccount('u-tester', 'Tess');
    accounts.grant(tester.id, 'founder');
    accounts.grant(tester.id, 'bugHunter');
    const maker = accounts.discordAccount('u-maker', 'Ri');
    const away = accounts.discordAccount('u-away', 'Al');
    accounts.grant(away.id, 'founder');
    accounts.discordAccount('u-plain', 'Pat');
    const bot = new WebtanBot(fake, dir, accounts, new Set([maker.friendCode]), () => {});
    fake.members = new Set(['u-tester', 'u-maker', 'u-owner']);
    await bot.syncRoles('u-owner');
    expect(fake.memberRoles.sort()).toEqual(
      [
        `u-owner:${ids.roles.owner}`,
        `u-tester:${ids.roles.founding}`,
        `u-tester:${ids.roles.bugHunter}`,
        `u-maker:${ids.roles.team}`,
      ].sort(),
    );
    fake.members.add('u-away');
    fake.memberRoles = [];
    await bot.syncRoles('u-owner');
    expect(fake.memberRoles).toEqual([`u-away:${ids.roles.founding}`]);
    expect(accounts.linkedAccount('u-plain')?.name).toBe('Pat');
    expect(accounts.discordIdOf(tester.id)).toBe('u-tester');
    expect(accounts.linkedAccount('u-nobody')).toBeNull();
  });

  it('patch notes: the newest the first time, then each new one once', async () => {
    const { fake, ids, bot } = await world();
    const notes = [
      { date: '2026-12-05', title: 'B', items: ['two'] },
      { date: '2026-12-04', title: 'A', items: ['one'] },
    ];
    await bot.postPatchNotes(notes);
    await bot.postPatchNotes(notes);
    await bot.postPatchNotes([{ date: '2026-12-06', title: 'C', items: ['three'] }, ...notes]);
    const posted = fake.messages
      .filter((m) => m.channel === ids.channels.patchNotes)
      .map((m) => String(m.content).split('\n')[0]);
    expect(posted).toEqual(['## B', '## C']);
  });
});
