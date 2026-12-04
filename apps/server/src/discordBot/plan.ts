/**
 * The Webtan Discord server, written down as data (docs/DISCORD_SERVER.md sections 2, 3 and 7; D237). `pnpm
 * discord-setup` makes the server match this: missing roles and channels are made, existing ones are updated in
 * place, nothing it doesn't know about is touched or deleted. Change the server here, then run it again.
 */
import { P } from './rest';

export type RoleKey = 'owner' | 'team' | 'moderator' | 'bugHunter' | 'founding' | 'beta' | 'player';

export interface RolePlan {
  key: RoleKey;
  name: string;
  color: number;
  hoist: boolean;
  /** Extra permissions on top of what everyone has. */
  perms: bigint;
  /** A file in launch-kit/discord (used when the server has role icons, Boost level 2). */
  icon?: string;
}

/** Top to bottom, as they show in the member list. */
export const ROLES: RolePlan[] = [
  { key: 'owner', name: 'Owner', color: 0xd9a441, hoist: true, perms: 0n, icon: 'role-owner-256.png' },
  {
    key: 'team',
    name: 'Team',
    color: 0x17a6b3,
    hoist: true,
    perms: P.MANAGE_MESSAGES | P.MANAGE_THREADS | P.MODERATE,
    icon: 'role-team-256.png',
  },
  {
    key: 'moderator',
    name: 'Moderator',
    color: 0x2e6fd8,
    hoist: true,
    perms: P.MANAGE_MESSAGES | P.MANAGE_THREADS | P.MODERATE,
    icon: 'role-moderator-256.png',
  },
  {
    key: 'bugHunter',
    name: 'Bug Hunter',
    color: 0xc0392b,
    hoist: false,
    perms: 0n,
    icon: 'role-bug-hunter-256.png',
  },
  {
    key: 'founding',
    name: 'Founding Tester',
    color: 0x8e4fc4,
    hoist: true,
    perms: 0n,
    icon: 'role-founding-tester-256.png',
  },
  {
    key: 'beta',
    name: 'Beta tester',
    color: 0x2e9b4a,
    hoist: false,
    perms: 0n,
    icon: 'role-beta-tester-256.png',
  },
  { key: 'player', name: 'Player', color: 0, hoist: false, perms: 0n },
];

export type ChannelKind = 'text' | 'announce' | 'forum' | 'media' | 'voice';

export interface ChannelPlan {
  key: string;
  name: string;
  kind: ChannelKind;
  topic?: string;
  /** Seconds between messages per member. */
  slow?: number;
  /** Everyone reads; only the team (and the bot) posts. */
  readOnly?: boolean;
  /** Forums: only these roles start posts (everyone may still reply). */
  postBy?: RoleKey[];
  tags?: string[];
  /** Forums: the reaction every post starts with (a vote). */
  reaction?: string;
  /** Use the channel Discord made when Community was switched on, rather than making a new one. */
  adopt?: 'rules' | 'updates';
}

export interface CategoryPlan {
  name: string;
  /** Only these roles (and the bot) see the category. */
  only?: RoleKey[];
  readOnly?: boolean;
  channels: ChannelPlan[];
}

export const CATEGORIES: CategoryPlan[] = [
  {
    name: 'START HERE',
    readOnly: true,
    channels: [
      { key: 'welcome', name: 'welcome', kind: 'text', topic: 'What Webtan is and how to start.' },
      { key: 'rules', name: 'rules', kind: 'text', topic: 'Please read before posting.', adopt: 'rules' },
      { key: 'howToPlay', name: 'how-to-play', kind: 'text', topic: 'Discord, browser and phone.' },
      { key: 'faq', name: 'faq', kind: 'text', topic: 'Sign-in, saves, blank boards, ranked.' },
    ],
  },
  {
    name: 'NEWS',
    readOnly: true,
    channels: [
      { key: 'announcements', name: 'announcements', kind: 'announce', topic: 'Releases and big news.' },
      { key: 'patchNotes', name: 'patch-notes', kind: 'text', topic: 'What changed in each update.' },
      {
        key: 'knownIssues',
        name: 'known-issues',
        kind: 'text',
        topic: 'What is broken and what we are doing.',
      },
      { key: 'roadmap', name: 'roadmap', kind: 'text', topic: 'What comes next.' },
    ],
  },
  {
    name: 'PLAY',
    channels: [
      {
        key: 'lfg',
        name: 'looking-for-game',
        kind: 'text',
        slow: 30,
        topic: 'Post your table code: "Table ABCDE, 2 seats, casual".',
      },
      { key: 'general', name: 'general', kind: 'text', topic: 'Chat about the game.' },
      { key: 'clips', name: 'clips-and-screenshots', kind: 'media', topic: 'Great games and funny moments.' },
      { key: 'table1', name: 'Table 1', kind: 'voice' },
      { key: 'table2', name: 'Table 2', kind: 'voice' },
      { key: 'table3', name: 'Table 3', kind: 'voice' },
      { key: 'rankedLounge', name: 'Ranked lounge', kind: 'voice' },
    ],
  },
  {
    name: 'FEEDBACK',
    channels: [
      {
        key: 'bugReports',
        name: 'bug-reports',
        kind: 'forum',
        postBy: ['beta', 'team', 'moderator'],
        topic:
          'One post per bug. Best: Report a bug in the game (it sends the game record).\n\nWhat happened:\nWhat you expected:\nHow to make it happen again (if you know):\nDevice and where (PC / phone; browser / Discord):\nScreenshot:',
        tags: [
          'new',
          'confirmed',
          'fixed',
          'verified',
          'closed',
          "can't reproduce",
          'duplicate',
          'not a bug',
          'PC',
          'phone',
          'Discord',
          'from the game',
        ],
      },
      {
        key: 'ideas',
        name: 'ideas',
        kind: 'forum',
        reaction: '👍',
        topic: 'One post per idea. Vote with a thumbs-up on the ones you like.',
        tags: ['under review', 'planned', 'done', 'not planned'],
      },
      { key: 'feedback', name: 'feedback', kind: 'text', topic: 'Opinions that are not bugs or ideas.' },
      {
        key: 'help',
        name: 'help',
        kind: 'forum',
        topic: 'Accounts, sign-in, "it will not load". The team marks answered posts solved.',
        tags: ['solved', 'sign-in', 'loading', 'account'],
      },
    ],
  },
  {
    name: 'BETA',
    only: ['beta'],
    channels: [
      { key: 'betaInfo', name: 'beta-info', kind: 'text', readOnly: true, topic: 'What to test this week.' },
      { key: 'betaChat', name: 'beta-chat', kind: 'text', topic: 'Testers talking.' },
    ],
  },
  {
    name: 'STUDIO',
    only: [],
    channels: [
      { key: 'team', name: 'team', kind: 'text', topic: 'Planning and decisions.' },
      { key: 'modLog', name: 'mod-log', kind: 'text', topic: 'AutoMod alerts.', adopt: 'updates' },
    ],
  },
];

/** AutoMod (section 7): Discord's own lists, spam, mention spam and scam phrases; alerts to #mod-log. */
export const AUTOMOD = [
  { name: 'Webtan: flagged words', trigger_type: 4, trigger_metadata: { presets: [1, 2, 3] } },
  { name: 'Webtan: spam', trigger_type: 3, trigger_metadata: {} },
  {
    name: 'Webtan: mention spam',
    trigger_type: 5,
    trigger_metadata: { mention_total_limit: 5, mention_raid_protection_enabled: true },
  },
  {
    name: 'Webtan: scams',
    trigger_type: 1,
    trigger_metadata: {
      keyword_filter: [
        'free nitro',
        'nitro giveaway',
        'steam gift',
        '*discord-gift*',
        '*dlscord*',
        'airdrop',
      ],
    },
  },
];

/** Stickers (5 fit a server without Boosts). */
export const STICKERS = ['sheep', 'gg', 'trophy', 'ohno', 'zzz'];

/** Server settings (section 7): Medium verification, scan all images, notify on mentions only. */
export const GUILD_SETTINGS = {
  verification_level: 2,
  explicit_content_filter: 2,
  default_message_notifications: 1,
  preferred_locale: 'en-US',
  description:
    'The home of Webtan, a free island game of settling, trading and building. Find a table, report bugs, suggest ideas and show off your best games.',
};
