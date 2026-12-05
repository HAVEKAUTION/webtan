/**
 * Webtan network protocol (JSON over one WebSocket at /ws). The server owns the game log; clients send
 * actions and receive their own redacted view + legal summary + redacted events. See ARCHITECTURE.md.
 */
import type { Reliability } from './publishing';
import type {
  Action,
  BiomeId,
  BotLevel,
  DevCard,
  GameEvent,
  GameLog,
  IslandChoice,
  LegalSummary,
  MapKind,
  PlayerView,
} from '@webtan/engine';

export const PROTOCOL_VERSION = 5;

/** Player colours a seat can pick (index = colour id). The web theme holds the matching paint, in this order. */
/**
 * Player colours. Ids are positions here, so new colours only ever go on the end. Twelve (owner 2026-12-05: the
 * primaries, and enough for tables of 10-12 one day).
 */
export const PLAYER_COLOR_NAMES = [
  'Red',
  'Blue',
  'Orange',
  'White',
  'Purple',
  'Pink',
  'Black',
  'Yellow',
  'Green',
  'Teal',
  'Brown',
  'Lime',
] as const;
export const PLAYER_COLOR_COUNT = PLAYER_COLOR_NAMES.length;

export interface RoomOptions {
  /** 2 is the duel (RULES §1.9); 5–6 players play on the large island (RULES §1.8). */
  playerCount: 2 | 3 | 4 | 5 | 6;
  /** Island size; 'auto' = large for 5–6 players (RULES §1.8). */
  islandSize: IslandChoice;
  /** On a 7, hands above this many cards discard half (7 standard, 9 in the duel preset). */
  discardLimit: 7 | 9;
  mapKind: MapKind;
  /** A board code (D212): when set, the table plays exactly this board and mapKind, biome and size are unused. */
  mapCode: string;
  /** Tile mix for the island (owner request: biomes). */
  biome: BiomeId;
  robberSteal: 'choose' | 'random';
  /** House rule (RULES §6.7): the robber's owner collects its tile's resource. */
  robberToll: boolean;
  /** RULES §6.8: players with 2 points or fewer can't be robbed. */
  friendlyRobber: boolean;
  /** RULES §4.3: random or balanced dice. */
  dice: 'random' | 'balanced';
  /** RULES §5.4 variant (D220): a 2 or a 12 pays both the 2 and the 12 tiles. */
  pairedExtremes: boolean;
  /** RULES §3.3 variant (D220): starting resources from the second settlement (standard) or both. */
  startingResources: 'second' | 'both';
  /** RULES §1.5 variant (D220): the table's own development deck; null = standard. */
  devCardMix: Record<DevCard, number> | null;
  /** RULES §3.5 variant (D221): in the duel, players bid points for the first seat. */
  seatBidding: boolean;
  victoryPoints: number;
  /** Pause before each bot action, so humans can follow. */
  botDelayMs: number;
  botLevel: BotLevel;
  /** Turn timer in seconds (TURN_SECONDS_CHOICES); 0 = off. */
  turnSeconds: number;
  /** Table info (D140): the card tracker (what others likely hold, from public plays). */
  cardTracker: boolean;
  /** Table info (D140): how many cards the bank has left. */
  showBank: boolean;
  /**
   * Ranked (D148): every seat a signed-in person, standard rules, a turn timer; the server rates the result and
   * anyone a bot is playing for at the end (left or AFK) places last and gets a ranked cooldown.
   */
  ranked: boolean;
  /** Open tables (D171): shown in Multiplayer > Open tables while waiting to start, so strangers can join. */
  listed: boolean;
  /** A weekly cup match (D219): the cup's id; '' for any other table. Only the cup queue makes these. */
  cup?: string;
}

/** One table waiting for players, as the open-tables list shows it (D171). */
export interface OpenTable {
  code: string;
  host: string;
  /** People seated / seats for people (the rest are bots). */
  people: number;
  open: number;
  playerCount: number;
  victoryPoints: number;
  biome: string;
  /** The host's reliability mark (D227), when signed in. */
  hostReliability?: Reliability;
  /** The table's rules in short words (D214); missing from older servers. */
  badges?: string[];
}

export const DEFAULT_ROOM_OPTIONS: RoomOptions = {
  playerCount: 4,
  mapKind: 'randomConstrained',
  mapCode: '',
  biome: 'standard',
  robberSteal: 'choose',
  robberToll: false,
  friendlyRobber: false,
  discardLimit: 7,
  islandSize: 'auto',
  dice: 'random',
  pairedExtremes: false,
  startingResources: 'second',
  devCardMix: null,
  seatBidding: false,
  victoryPoints: 10,
  botDelayMs: 900,
  botLevel: 'normal',
  turnSeconds: 90,
  cardTracker: false,
  showBank: true,
  ranked: false,
  listed: false,
};

export interface LobbySeat {
  kind: 'human' | 'bot';
  /** Client sitting here (human seats). */
  clientId: string | null;
  name: string;
  connected: boolean;
  /** Colour id (PLAYER_COLOR_NAMES); unique per room. */
  color: number;
  /** A bot's own difficulty (D195); missing = the table's botLevel. */
  level?: BotLevel;
  /** Where the person here is playing from (D155), as their game reports it. */
  platform?: Platform;
  phone?: boolean;
}

export type Platform = 'discord' | 'web';

export interface LobbyClient {
  id: string;
  name: string;
  connected: boolean;
  seat: number | null;
  /** Signed-in players, while the table waits: their reliability mark (D227). */
  reliability?: Reliability;
  /** Signed-in players: friend code for their public player card (GET /api/players/<code>, D144). */
  profile?: string;
}

export interface LobbyState {
  /** The table's join code ("LAN" for the local-network table). */
  code: string;
  started: boolean;
  /** Increments with every new game, so clients can tell games apart. */
  gameId: number;
  hostId: string | null;
  seats: LobbySeat[];
  clients: LobbyClient[];
  options: RoomOptions;
  /** The board code of the table's last game (D214), for "Same board again"; null before the first game. */
  lastBoard?: string | null;
  /**
   * A Quick play table (D273): the server starts it by itself. `startsInMs`: when, counted from this message (bots
   * take the empty seats then); null while nobody is sitting.
   */
  quick?: { startsInMs: number | null };
  /**
   * Provable fairness (D96): `commit` = sha256 of the server's secret for the next game, published before anyone
   * sends their random string; `last` reveals the previous game's secret once that game is over.
   */
  fairness: { commit: string; last: FairnessProof | null };
  /** The last ranked game's result per seat (D148), once it is over. */
  rankedResult?: RankedSeatResult[] | null;
}

export interface RankedSeatResult {
  seat: number;
  name: string;
  place: number;
  before: number;
  after: number;
  /** Left or AFK at the end: placed last and given a ranked cooldown. */
  abandoned: boolean;
  /** A cup match (D219): what it did to this player's run (before/after are then unused). */
  cup?: { outcome: 'win' | 'safe' | 'loss'; wins: number; losses: number; done: boolean };
}

export type ClientMessage =
  /** `room`: a join code, 'new' to open a new table, or absent for the LAN table. */
  /**
   * `room`: a join code, 'new', or 'discord:<instanceId>' (the table for a Discord Activity). `session`: a sign-in
   * token, for pages where cookies may be blocked (inside Discord).
   */
  | {
      t: 'hello';
      clientId: string;
      name: string;
      protocol: number;
      room?: string;
      session?: string;
      /** Where this player is playing from (D155): shown as a small icon by their name. Cosmetic only. */
      platform?: Platform;
      phone?: boolean;
      /** This page's id for "one place at a time" (D252): a signed-in account plays in one window at once. */
      device?: string;
    }
  | { t: 'sit'; seat: number }
  | { t: 'stand' }
  /** Pick your seat's colour; if another seat has it, the two swap. */
  | { t: 'color'; color: number }
  | { t: 'setSeat'; seat: number; kind: 'human' | 'bot' }
  /** Host: one bot's own difficulty (D195), before the game starts. */
  | { t: 'botLevel'; seat: number; level: BotLevel }
  | { t: 'options'; options: Partial<RoomOptions> }
  | { t: 'start' }
  | { t: 'action'; action: Action }
  | { t: 'backToLobby' }
  | { t: 'getLog' }
  /** Your own random string, mixed into the next game's seed (provable fairness). */
  | { t: 'entropy'; value: string }
  /** "I'm here": a person a bot was playing for (after timeouts) takes their seat back. */
  | { t: 'back' }
  /** Host only: remove someone from the table; they can't come back to it. */
  | { t: 'remove'; clientId: string }
  /** Quick chat (D169): one of QUICK_CHAT by number; nothing typed, so nothing to moderate. */
  | { t: 'chat'; phrase: number }
  /** Emote (D192): one of EMOTES by number, shown over the sender's banner; same limit as chat. */
  | { t: 'emote'; emote: number }
  /** Vote to pause (D165): ask, answer, or resume early. */
  | { t: 'pause'; do: 'ask' | 'yes' | 'no' | 'resume' }
  /**
   * D271: keep this open page up to date (friends, invites, one place at a time, player counts) over this socket
   * instead of polling. Instead of hello, not with it. `session`: as in hello. `region`, `visitor`: as /api/activity.
   */
  | {
      t: 'watch';
      protocol: number;
      device: string;
      where: Platform;
      region: string;
      visitor: string;
      session?: string;
    }
  /** On a watch socket: "Play here" (D252). */
  | { t: 'here'; take: true };

/** Quick chat phrases (D169): fixed, friendly, useful mid-game. Index = the number sent. Append only. */
export const QUICK_CHAT = [
  'Hello!',
  'Good luck!',
  'Nice move!',
  'Anyone have ore?',
  'Anyone have lumber?',
  'Anyone have brick?',
  'Anyone have wool?',
  'Anyone have grain?',
  'Check my offer',
  'No thanks',
  'One moment',
  'Oops!',
  'Well played',
  'Good game!',
  'Thanks!',
  // owner 2026-12-04: answers to "Anyone have...?", and friendly banter
  'I do!',
  'Not me',
  'Deal!',
  'Your turn!',
  'Let me think...',
  'Taking your time?',
  "Dice won't roll themselves!",
  'I smell a robber...',
  'Are you serious?!',
  'So close!',
  'Leave my sheep alone!',
  'Rematch?',
] as const;

/**
 * Emotes (D192, owner 2026-12-04: "I don't think we've added quick chats an emotes"): little pictures drawn in our
 * own style (ui/emotes.tsx), never emoji. Index = the number sent. Append only.
 */
export const EMOTES = [
  { id: 'ahoy', label: 'Ahoy!' },
  { id: 'sheep', label: 'Baa!' },
  { id: 'heart', label: 'Love it' },
  { id: 'wow', label: 'Wow!' },
  { id: 'hmm', label: 'Hmm...' },
  { id: 'sneaky', label: 'Sneaky!' },
  { id: 'ohno', label: 'Oh no!' },
  { id: 'gg', label: 'Good game' },
  // earned (owner 2026-12-04: "include emotes to earn"; web progress/emotes.ts says how)
  { id: 'zzz', label: 'Wake up!' },
  { id: 'dice', label: 'Roll it!' },
  { id: 'trophy', label: 'Victory!' },
  { id: 'crown', label: 'All hail!' },
  // the islanders, one per kind of island (owner 2026-12-05: "go by biome ... a farmer for wheat, sheep for sheep,
  // miner for ore"); earned by winning there
  { id: 'farmer', label: 'Good harvest!' },
  { id: 'shepherd', label: 'Wool for sale!' },
  { id: 'lumberjack', label: 'Timber!' },
  { id: 'miner', label: 'Struck ore!' },
  { id: 'brickmaker', label: 'Solid as brick!' },
  { id: 'nomad', label: 'Onward!' },
] as const;
export type EmoteId = (typeof EMOTES)[number]['id'];

export interface SeatPublic {
  name: string;
  kind: 'human' | 'bot';
  connected: boolean;
  color: number;
  platform?: Platform;
  phone?: boolean;
}

/** A pause vote, or the game paused (D165). `until`: when it ends by itself, as ms left. */
export interface PausePublic {
  state: 'vote' | 'paused';
  by: number;
  yes: number[];
  leftMs: number;
}

export type ServerMessage =
  /** Watch sockets (D271): the friends list (the shape /api/friends returns), sent when it changes. */
  | { t: 'friends'; list: unknown }
  /** Watch sockets: whether this page holds the account (one place at a time, D252). */
  | { t: 'here'; ok: true }
  | { t: 'here'; ok: false; where: Platform }
  /** Watch sockets: how many people are on (as /api/activity). */
  | { t: 'activity'; online: number; inRegion: number; playing: number }
  | { t: 'lobby'; lobby: LobbyState; you: string }
  | {
      t: 'game';
      view: PlayerView;
      /** Legal summary for your seat (null if you are spectating). */
      legal: LegalSummary | null;
      mySeat: number | null;
      seats: SeatPublic[];
      /** Redacted events starting at index `from` of the game's event list. */
      events: GameEvent[];
      from: number;
      /** Time left on the turn clock in ms (null = no clock running). */
      remainingMs: number | null;
      turnSeconds: number;
      /** Full length of the current countdown in ms (the turn's time, or a quick step's). */
      periodMs: number;
      pause?: PausePublic | null;
    }
  | { t: 'error'; message: string }
  /** Quick chat from a seat (D169). */
  | { t: 'chat'; seat: number; phrase: number }
  | { t: 'emote'; seat: number; emote: number }
  /** The table could not be joined (unknown code, server full): the client should stop reconnecting. */
  | { t: 'noRoom'; message: string }
  | { t: 'log'; log: GameLog };

export * from './clock';
export * from './botPace';
export * from './sha256';
export * from './moderation';
import type { FairnessProof } from './sha256';

export { mapName, ruleBadges } from './badges';
export {
  BUILT_IN_RULE_SETS,
  RULE_FIELDS,
  changedRules,
  pickRules,
  sameRules,
  standardRules,
  validRules,
  validDeck,
  type RuleChoices,
  type RuleSet,
  type SavedRuleSet,
} from './rulesets';
export { FEATURED_ROTATION, featuredRanked, type Featured } from './featured';
export {
  CUP_FINALIST_WINS,
  CUP_MAX_LOSSES,
  CUP_MAX_WINS,
  CUP_THEMES,
  addToRun,
  cupOutcome,
  cupRules,
  weeklyCup,
  type Cup,
  type CupOutcome,
  type CupRun,
  type CupTheme,
} from './cup';
export {
  PUBLISH_GAP_MS,
  PUBLISH_MIN_LEVEL,
  RANKED_MIN_GAMES,
  RELIABILITY_MIN_GAMES,
  reliabilityOf,
  type Reliability,
  REPORTS_TO_HIDE,
  publishBlock,
  rankedLock,
  publishSlots,
  type PublishStatus,
  type PublishedMap,
} from './publishing';
export {
  KEEP_KINDS,
  TOMBSTONE_MS,
  cleanKept,
  isKeepKind,
  mergeKept,
  type KeepKind,
  type KeptItem,
} from './keep';
