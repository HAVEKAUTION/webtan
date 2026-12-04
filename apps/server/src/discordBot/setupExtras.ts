/**
 * The rest of the server setup (D237): emoji and stickers from launch-kit/emotes, AutoMod, onboarding, the posts in
 * the read-only channels, a never-expiring invite and the bot's slash commands. Each step that Discord refuses is
 * reported and skipped, so one problem never leaves the server half-built.
 */
import { EMOTES } from '@webtan/protocol';
import { COMMANDS } from './commands';
import { AUTOMOD, CATEGORIES, STICKERS } from './plan';

const channelName = (key: string) =>
  CATEGORIES.flatMap((c) => c.channels).find((c) => c.key === key)?.name ?? key;
import { POSTS, fillChannels } from './posts';
import { dataUri, type ServerIds, type SetupDeps } from './setup';

/** A new id in Discord's own format (a "snowflake"): onboarding wants one on each new question and answer (D241). */
export const snowflake = (n: number, now = Date.now()) =>
  String(((BigInt(now) - 1420070400000n) << 22n) + BigInt(n));

export async function setupExtras(d: SetupDeps, guildId: string, ids: ServerIds) {
  const step = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      d.log(`  ${what}: skipped (${(e as Error).message.slice(0, 160)})`);
    }
  };
  const { rest, log } = d;

  await step('emoji', async () => {
    const have = new Set(
      (await rest.get<{ name: string }[]>(`/guilds/${guildId}/emojis`)).map((e) => e.name),
    );
    let made = 0;
    for (const { id } of EMOTES)
      for (const [name, file] of [
        [`webtan_${id}`, `emotes/${id}-128.png`],
        [`webtan_${id}_anim`, `emotes/${id}-128.gif`],
      ] as const) {
        const data = have.has(name) ? null : d.kit(file);
        if (!data) continue;
        await step(`emoji ${name}`, async () => {
          await rest.send('POST', `/guilds/${guildId}/emojis`, {
            name,
            image: dataUri(data, file),
            roles: [],
          });
          made++;
        });
      }
    log(`  emoji: ${made} added`);
  });

  await step('stickers', async () => {
    const have = new Set(
      (await rest.get<{ name: string }[]>(`/guilds/${guildId}/stickers`)).map((s) => s.name),
    );
    for (const id of STICKERS) {
      const label = EMOTES.find((e) => e.id === id)?.label ?? id;
      const name = `Webtan ${id}`;
      const data = have.has(name) ? null : d.kit(`emotes/${id}-320.png`);
      if (!data) continue;
      await step(`sticker ${name}`, async () => {
        await rest.form(
          `/guilds/${guildId}/stickers`,
          { name, description: `${label} (Webtan emote)`, tags: id },
          { name: `${id}.png`, type: 'image/png', data },
        );
        log(`  sticker ${name}: added`);
      });
    }
  });

  await step('AutoMod', async () => {
    const have = await rest.get<{ id: string; name: string }[]>(`/guilds/${guildId}/auto-moderation/rules`);
    for (const rule of AUTOMOD) {
      const body = {
        ...rule,
        event_type: 1,
        enabled: true,
        exempt_roles: [ids.roles.team, ids.roles.moderator].filter(Boolean),
        actions: [
          { type: 1, metadata: { custom_message: 'Blocked by the server rules. See #rules.' } },
          ...(ids.channels.modLog ? [{ type: 2, metadata: { channel_id: ids.channels.modLog } }] : []),
        ],
      };
      const old = have.find((r) => r.name === rule.name);
      await step(`AutoMod "${rule.name}"`, async () => {
        if (old) {
          const { trigger_type: _t, ...patch } = body;
          await rest.send('PATCH', `/guilds/${guildId}/auto-moderation/rules/${old.id}`, patch);
        } else await rest.send('POST', `/guilds/${guildId}/auto-moderation/rules`, body);
      });
    }
    log('  AutoMod: flagged words, spam, mention spam, scam phrases; alerts to #mod-log');
  });

  await step('onboarding', async () => {
    const c = ids.channels;
    const r = ids.roles;
    const now = await rest.get<{ prompts?: { id: string; options: { id: string }[] }[] }>(
      `/guilds/${guildId}/onboarding`,
    );
    const old = now.prompts?.[0];
    const option = (
      i: number,
      title: string,
      description: string,
      roles: (string | undefined)[],
      chans: (string | undefined)[],
    ) => ({
      id: old?.options[i]?.id ?? snowflake(i + 1),
      title,
      description,
      role_ids: roles.filter(Boolean),
      channel_ids: chans.filter(Boolean),
      emoji: null,
    });
    await rest.send('PUT', `/guilds/${guildId}/onboarding`, {
      enabled: true,
      mode: 0,
      default_channel_ids: [
        c.welcome,
        c.rules,
        c.howToPlay,
        c.faq,
        c.announcements,
        c.patchNotes,
        c.knownIssues,
        c.lfg,
        c.general,
        c.clips,
        c.ideas,
        c.feedback,
        c.help,
      ].filter(Boolean),
      prompts: [
        {
          id: old?.id ?? snowflake(0),
          type: 0,
          title: 'What brings you here?',
          single_select: true,
          required: true,
          in_onboarding: true,
          options: [
            option(0, 'Play', 'Find tables and chat about the game', [r.player], [c.lfg]),
            option(
              1,
              'Test the beta',
              'Try new things first and report bugs',
              [r.player, r.beta],
              [c.betaInfo],
            ),
            option(2, 'Just looking', 'Have a look around', [r.player], []),
          ],
        },
      ],
    });
    log('  onboarding: on, with "What brings you here?"');
  });

  await step('posts', async () => {
    for (const post of POSTS) {
      const channel = ids.channels[post.channel];
      if (!channel) continue;
      const content = fillChannels(post.content, ids.channels);
      const old = ids.posts[post.key];
      let id: string | null = null;
      if (old)
        id = await rest
          .send<{ id: string }>('PATCH', `/channels/${channel}/messages/${old}`, { content })
          .then((m) => m.id)
          .catch(() => null);
      if (!id) {
        const data = post.image ? d.kit(post.image) : null;
        const file = post.image?.split('/').pop() ?? '';
        const m = await rest.send<{ id: string }>(
          'POST',
          `/channels/${channel}/messages`,
          {
            content,
            allowed_mentions: { parse: [] },
            ...(data ? { attachments: [{ id: 0, filename: file }] } : {}),
          },
          data ? [{ name: file, type: 'image/jpeg', data }] : undefined,
        );
        id = m.id;
        if (post.pin) await rest.send('PUT', `/channels/${channel}/pins/${id}`).catch(() => {});
        log(`  post in #${channelName(post.channel)}: written`);
      }
      ids.posts[post.key] = id;
    }
  });

  await step('invite link', async () => {
    if (!ids.channels.welcome) return;
    const inv = await rest.send<{ code: string }>('POST', `/channels/${ids.channels.welcome}/invites`, {
      max_age: 0,
      max_uses: 0,
      unique: false,
    });
    ids.invite = `https://discord.gg/${inv.code}`;
  });

  await step('slash commands', async () => {
    await rest.send('PUT', `/applications/${d.appId}/guilds/${guildId}/commands`, COMMANDS);
    log(`  slash commands: ${COMMANDS.map((c) => `/${c.name}`).join(', ')}`);
  });
}
