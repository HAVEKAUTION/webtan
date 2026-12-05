/**
 * Builds the Webtan Discord server from plan.ts (D237), and can be run again at any time: whatever exists is found
 * (by the id it was given last time, else by name) and brought in line; nothing else is touched. Roles and channels
 * here; emoji, stickers, AutoMod, onboarding and the posts in setupExtras.ts.
 */
import {
  CATEGORIES,
  GUILD_SETTINGS,
  RETIRED_CATEGORIES,
  RETIRED_CHANNELS,
  ROLES,
  type CategoryPlan,
  type ChannelPlan,
  type RoleKey,
} from './plan';
import { P, type Rest } from './rest';
import { setupExtras } from './setupExtras';

/** What the setup made, saved as data/discord-server.json so the bot knows where things are. */
export interface ServerIds {
  guildId: string;
  roles: Partial<Record<RoleKey, string>>;
  categories: Record<string, string>;
  channels: Record<string, string>;
  posts: Record<string, string>;
  invite?: string;
}

export interface SetupDeps {
  rest: Rest;
  appId: string;
  /** A file from launch-kit/ (null if missing). */
  kit: (path: string) => Uint8Array | null;
  log: (line: string) => void;
  previous: ServerIds | null;
}

export class SetupStop extends Error {}

interface Guild {
  id: string;
  name: string;
  owner_id: string;
  features: string[];
  icon: string | null;
  banner: string | null;
  splash: string | null;
  rules_channel_id: string | null;
  public_updates_channel_id: string | null;
}
interface Role {
  id: string;
  name: string;
  color: number;
  hoist: boolean;
  permissions: string;
  position: number;
  icon: string | null;
  tags?: { bot_id?: string };
}
export interface Channel {
  id: string;
  name: string;
  type: number;
  parent_id?: string | null;
  available_tags?: { id: string; name: string }[];
}

const TYPE = { text: 0, voice: 2, category: 4, announce: 5, forum: 15, media: 16 } as const;
export const dataUri = (data: Uint8Array, file: string) =>
  `data:image/${file.endsWith('.gif') ? 'gif' : file.endsWith('.jpg') ? 'jpeg' : 'png'};base64,${Buffer.from(data).toString('base64')}`;

export async function setupServer(d: SetupDeps): Promise<ServerIds> {
  const { rest, log } = d;
  const guilds = await rest.get<{ id: string; name: string }[]>('/users/@me/guilds');
  if (!guilds.length) throw new SetupStop('The bot is not in a server yet.');
  // the bot is public (Discord requires it for verification), so someone else could add it to their server: the
  // first time, only a server called Webtan is built, and never one of several of that name
  const named = guilds.filter((g) => g.name === 'Webtan');
  const pick =
    guilds.find((g) => g.id === d.previous?.guildId) ?? (named.length === 1 ? named[0] : undefined);
  if (!pick)
    throw new SetupStop(
      named.length
        ? 'The bot is in more than one server called Webtan. Remove it from the wrong one (Server Settings > Integrations), then run this again.'
        : `The bot is not in a server called Webtan (it is in: ${guilds.map((g) => g.name).join(', ')}). Name your server Webtan, or add the bot to it, then run this again.`,
    );
  const guild = await rest.get<Guild>(`/guilds/${pick.id}`);
  if (!guild.features.includes('COMMUNITY'))
    throw new SetupStop(
      `"${guild.name}" is not a Community server yet. In Discord: Server Settings > Enable Community, go through the steps (let it create the rules and updates channels for you), then run this again.`,
    );
  log(`Setting up "${guild.name}".`);
  const ids: ServerIds = {
    guildId: guild.id,
    roles: {},
    categories: {},
    channels: {},
    posts: { ...(d.previous?.guildId === guild.id ? d.previous.posts : {}) },
    invite: d.previous?.invite,
  };
  const prev = d.previous?.guildId === guild.id ? d.previous : null;

  // ---------- roles
  const roles = await rest.get<Role[]>(`/guilds/${guild.id}/roles`);
  const botRole = roles.find((r) => r.tags?.bot_id === d.appId);
  const icons = guild.features.includes('ROLE_ICONS');
  for (const plan of ROLES) {
    const have = roles.find((r) => r.id === prev?.roles[plan.key]) ?? roles.find((r) => r.name === plan.name);
    const want = { name: plan.name, color: plan.color, hoist: plan.hoist, permissions: String(plan.perms) };
    const iconFile = icons && plan.icon ? d.kit(`discord/${plan.icon}`) : null;
    const icon = iconFile && !have?.icon ? { icon: dataUri(iconFile, plan.icon!) } : {};
    if (!have) {
      const made = await rest.send<Role>('POST', `/guilds/${guild.id}/roles`, {
        ...want,
        ...icon,
        mentionable: false,
      });
      ids.roles[plan.key] = made.id;
      log(`  role ${plan.name}: made`);
    } else {
      ids.roles[plan.key] = have.id;
      const same =
        have.color === want.color &&
        have.hoist === want.hoist &&
        BigInt(have.permissions) === plan.perms &&
        !icon.icon;
      if (!same) {
        await rest.send('PATCH', `/guilds/${guild.id}/roles/${have.id}`, { ...want, ...icon });
        log(`  role ${plan.name}: updated`);
      }
    }
  }
  if (botRole) {
    // our roles in plan order, just under the bot's own (it can't move anything above itself)
    const order = ROLES.map((r, i) => ({
      id: ids.roles[r.key]!,
      position: Math.max(1, botRole.position - 1 - i),
    }));
    await rest.send('PATCH', `/guilds/${guild.id}/roles`, order).catch((e: Error) => {
      log(`  could not sort the roles (${e.message.slice(0, 80)}); drag them by hand if the order matters.`);
    });
  }

  // ---------- categories and channels
  const channels = await rest.get<Channel[]>(`/guilds/${guild.id}/channels`);
  const used = new Set<string>();
  const find = (key: string, name: string, type: number, adopt?: string | null) => {
    const prevId = key.startsWith('cat:') ? prev?.categories[key.slice(4)] : prev?.channels[key];
    const c =
      channels.find((x) => x.id === prevId && !used.has(x.id)) ??
      (adopt ? channels.find((x) => x.id === adopt && !used.has(x.id)) : undefined) ??
      channels.find((x) => x.name === name && x.type === type && !used.has(x.id));
    if (c) used.add(c.id);
    return c;
  };
  for (const [ci, cat] of CATEGORIES.entries()) {
    const overwrites = permissionOverwrites(guild.id, ids.roles, botRole?.id, cat);
    const have = find(`cat:${cat.name}`, cat.name, TYPE.category);
    const catId = have
      ? (
          await rest.send<Channel>('PATCH', `/channels/${have.id}`, {
            name: cat.name,
            position: ci,
            permission_overwrites: overwrites,
          })
        ).id
      : (
          await rest.send<Channel>('POST', `/guilds/${guild.id}/channels`, {
            name: cat.name,
            type: TYPE.category,
            position: ci,
            permission_overwrites: overwrites,
          })
        ).id;
    if (!have) log(`  category ${cat.name}: made`);
    ids.categories[cat.name] = catId;
    for (const [i, ch] of cat.channels.entries()) {
      const type = TYPE[ch.kind];
      const adopt =
        ch.adopt === 'rules'
          ? guild.rules_channel_id
          : ch.adopt === 'updates'
            ? guild.public_updates_channel_id
            : null;
      const existing = find(ch.key, ch.name, type, adopt);
      const body = channelBody(
        ch,
        catId,
        permissionOverwrites(guild.id, ids.roles, botRole?.id, cat, ch),
        existing,
      );
      // sorted one channel at a time: Discord refused the all-at-once reorder on the owner's server (D240)
      body.position = i;
      let c: Channel;
      try {
        c = existing
          ? await rest.send<Channel>('PATCH', `/channels/${existing.id}`, body)
          : await rest.send<Channel>('POST', `/guilds/${guild.id}/channels`, { ...body, type });
        if (!existing) log(`  ${ch.kind === 'voice' ? '' : '#'}${ch.name}: made`);
      } catch (e) {
        if (ch.kind !== 'media') {
          // one channel Discord refuses never stops the rest
          log(`  #${ch.name}: skipped (${(e as Error).message.slice(0, 120)})`);
          continue;
        }
        // not every server may have media (gallery) channels (owner's first run, 2026-12-05): a text channel does
        const asText = channels.find((x) => x.name === ch.name && x.type === TYPE.text && !used.has(x.id));
        if (asText) used.add(asText.id);
        c = asText
          ? await rest.send<Channel>('PATCH', `/channels/${asText.id}`, body)
          : await rest.send<Channel>('POST', `/guilds/${guild.id}/channels`, { ...body, type: TYPE.text });
        if (!asText) log(`  #${ch.name}: made (as a text channel; this server can't have a gallery channel)`);
      }
      ids.channels[ch.key] = c.id;
    }
  }

  // ---------- channels the minimal server dropped (D260): only ones this tool made (saved id, or exact name and kind)
  const gone = async (id: string, label: string) => {
    try {
      await rest.send('DELETE', `/channels/${id}`);
      log(`  ${label}: removed`);
    } catch (e) {
      log(
        `  ${label}: could not remove (${(e as Error).message.slice(0, 80)}); delete it by hand if you like`,
      );
    }
  };
  for (const r of RETIRED_CHANNELS) {
    const c =
      find(r.key, r.name, TYPE[r.kind]) ?? (r.kind === 'media' ? find(r.key, r.name, TYPE.text) : undefined);
    if (c) await gone(c.id, `${r.kind === 'voice' ? '' : '#'}${r.name}`);
  }
  for (const name of RETIRED_CATEGORIES) {
    const c = find(`cat:${name}`, name, TYPE.category);
    if (!c) continue;
    const left = (await rest.get<Channel[]>(`/guilds/${guild.id}/channels`)).filter(
      (x) => x.parent_id === c.id,
    );
    if (left.length === 0) await gone(c.id, `category ${name}`);
    else log(`  category ${name}: kept, it still holds channels you made yourself`);
  }

  // ---------- server settings and pictures (pictures only where none is set, so the owner's own choice stays)
  const pic = (file: string, feature: string | null, now: string | null) => {
    if (now || (feature && !guild.features.includes(feature))) return undefined;
    const data = d.kit(file);
    return data ? dataUri(data, file) : undefined;
  };
  // one setting at a time: Discord refused the all-in-one change on the owner's server without saying which part
  // (403, D240), so each is tried on its own and a refused one is named and skipped
  const settings: [string, Record<string, unknown>][] = [
    [
      'verification Medium, image filter on, mentions-only notifications',
      {
        verification_level: GUILD_SETTINGS.verification_level,
        explicit_content_filter: GUILD_SETTINGS.explicit_content_filter,
        default_message_notifications: GUILD_SETTINGS.default_message_notifications,
      },
    ],
    [
      'description and language',
      { description: GUILD_SETTINGS.description, preferred_locale: GUILD_SETTINGS.preferred_locale },
    ],
    ['welcome messages in #general', { system_channel_id: ids.channels.general }],
    ['#rules as the rules channel', { rules_channel_id: ids.channels.rules }],
    ['#mod-log for Discord updates', { public_updates_channel_id: ids.channels.modLog }],
    ['#mod-log for safety alerts', { safety_alerts_channel_id: ids.channels.modLog }],
    ['server icon', { icon: pic('discord/server-icon-512.png', null, guild.icon) }],
    ['server banner', { banner: pic('discord/server-banner-960x540.jpg', 'BANNER', guild.banner) }],
    [
      'invite background',
      { splash: pic('discord/invite-background-1920x1080.jpg', 'INVITE_SPLASH', guild.splash) },
    ],
  ];
  for (const [what, body] of settings) {
    if (Object.values(body).every((v) => v === undefined)) continue;
    await rest
      .send('PATCH', `/guilds/${guild.id}`, body)
      .then(() => log(`  ${what}: set`))
      .catch((e: Error) => log(`  ${what}: skipped (${e.message.slice(0, 200)})`));
  }

  await setupExtras(d, guild.id, ids);
  return ids;
}

type Overwrite = { id: string; type: 0 | 1; allow: string; deny: string };

/** Who sees and posts where (section 2): locked categories, read-only channels, forums only some roles start posts in. */
export function permissionOverwrites(
  guildId: string,
  roles: Partial<Record<RoleKey, string>>,
  botRoleId: string | undefined,
  cat: CategoryPlan,
  ch?: ChannelPlan,
): Overwrite[] {
  const map = new Map<string, { allow: bigint; deny: bigint }>();
  const add = (id: string | undefined, allow: bigint, deny = 0n) => {
    if (!id) return;
    const o = map.get(id) ?? { allow: 0n, deny: 0n };
    o.allow |= allow;
    o.deny |= deny;
    map.set(id, o);
  };
  const staff = [roles.team, roles.moderator];
  const talk = P.SEND | P.THREAD_SEND;
  if (cat.only) {
    add(guildId, 0n, P.VIEW);
    for (const k of cat.only) add(roles[k], P.VIEW);
    for (const id of staff) add(id, P.VIEW);
  }
  if (cat.readOnly || ch?.readOnly) {
    add(guildId, 0n, talk | P.PUBLIC_THREADS | P.PRIVATE_THREADS);
    for (const id of staff) add(id, talk);
  }
  if (ch?.postBy) {
    add(guildId, 0n, P.SEND);
    for (const k of ch.postBy) add(roles[k], P.SEND);
  }
  if (map.size) add(botRoleId, P.VIEW | talk | P.EMBED | P.ATTACH | P.HISTORY | P.MANAGE_THREADS);
  return [...map].map(([id, o]) => ({
    id,
    type: 0,
    allow: String(o.allow),
    deny: String(o.deny & ~o.allow),
  }));
}

function channelBody(ch: ChannelPlan, parent: string, overwrites: Overwrite[], existing?: Channel) {
  const body: Record<string, unknown> = {
    name: ch.name,
    parent_id: parent,
    permission_overwrites: overwrites,
  };
  if (ch.kind !== 'voice') body.topic = ch.topic ?? '';
  if (ch.kind === 'text' || ch.kind === 'forum' || ch.kind === 'media')
    body.rate_limit_per_user = ch.slow ?? 0;
  if (ch.tags) {
    // keep tags that exist (posts use them), add the missing ones
    const have = existing?.available_tags ?? [];
    const names = new Set(have.map((t) => t.name));
    body.available_tags = [...have, ...ch.tags.filter((t) => !names.has(t)).map((name) => ({ name }))].slice(
      0,
      20,
    );
  }
  if (ch.reaction) body.default_reaction_emoji = { emoji_name: ch.reaction };
  return body;
}
