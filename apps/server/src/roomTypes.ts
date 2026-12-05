/** Types and constants shared by a table (room.ts) and the code around it: clients, ranked hooks, the saved form, timings. Split out of room.ts (D270). */
import type { Opponent } from '@webtan/protocol/progress';
import { type GameLog as EngineLog, type GameEvent } from '@webtan/engine';
import {
  type LobbySeat,
  type Platform,
  type RankedSeatResult,
  type RoomOptions,
  type ServerMessage,
  type Reliability,
  featuredRanked,
  type CupOutcome,
  type CupRun,
  type FairnessProof,
} from '@webtan/protocol';

export interface Client {
  id: string;
  name: string;
  connected: boolean;
  send: (m: ServerMessage) => void;
  /** Index into room.events of the next event this client hasn't received. */
  eventCursor: number;
  /** Ends this client's connection (used when the host removes them). */
  close?: () => void;
  /** Signed-in players: their friend code, so others can open their player card (D144). */
  profile?: string;
  /** Signed-in players: their account (ranked games, D148). Never sent to other clients. */
  accountId?: string;
  /** Where they play from (D155). */
  platform?: Platform;
  phone?: boolean;
}

/** What a table needs from the ranked records (ranked/store.ts), so Room stays free of the database. */
export interface RankedHooks {
  check(accountIds: string[], names: string[]): string | null;
  record(
    code: string,
    seats: { accountId: string; place: number; won: boolean; abandoned: boolean }[],
  ): { before: number; after: number }[];
  /** A ranked game ended: its events, for the anti-collusion check (D170). */
  trades?(accounts: string[], events: readonly GameEvent[]): void;
  /** A weekly cup match ended (D219): each seat's outcome goes on their run; returns the runs in seat order. */
  cup?(
    cup: string,
    seats: { accountId: string; place: number; abandoned: boolean }[],
  ): { outcome: CupOutcome; run: CupRun }[];
  /** Any finished game (ranked or not): count XP and achievements for the signed-in seats (D162). */
  progress?(log: EngineLog, seats: { accountId: string; seat: number; opponents: Opponent[] }[]): void;
  /** The reliability mark (D227): signed-in players seated when a game starts, at its end, or when the host ends it. */
  reliability?(what: 'started' | 'finished' | 'cancelled', accounts: string[]): void;
  /** A signed-in player's mark, for lobbies and open tables (D227). */
  reliabilityOf?(accountId: string): Reliability;
}

/** The rules a ranked game must use (D148): the standard game, nothing that changes the odds. */
/** The board ranked plays right now (D218): the featured map, standard tiles, size by player count. */
export function rankedMap(now: number): Pick<RoomOptions, 'mapKind' | 'mapCode' | 'biome' | 'islandSize'> {
  return { mapKind: featuredRanked(now).mapKind, mapCode: '', biome: 'standard', islandSize: 'auto' };
}

export function rankedProblem(o: RoomOptions): string | null {
  if (o.playerCount !== 3 && o.playerCount !== 4) return 'Ranked games are for 3 or 4 players.';
  if (o.victoryPoints !== 10) return 'Ranked games are played to 10 points.';
  if (
    o.discardLimit !== 7 ||
    o.robberSteal !== 'choose' ||
    o.robberToll ||
    o.friendlyRobber ||
    o.dice !== 'random' ||
    o.pairedExtremes ||
    o.startingResources !== 'second' ||
    o.devCardMix !== null
  )
    return 'Ranked games use the standard rules (no house rules).';
  if (o.turnSeconds === 0) return 'Ranked games need a turn timer.';
  return null;
}

/** A player who drops out mid-game gets this long to come back before a bot stands in for them (D57). */
/** How long a matchmade table waits for everyone to arrive (D161). */
export const RESERVE_WAIT_MS = 90_000;

/** Most people connected to one table at once (players plus watchers). */
export const MAX_CLIENTS_PER_ROOM = 16;

/** Timed-out turns in a row before a bot plays for a person who is still connected but not responding. */
export const IDLE_STAND_IN = 3;

export const STAND_IN_AFTER_MS = Number(process.env.STAND_IN_MS ?? 45_000);

/** A table as written to disk (Room.toSaved). */
export interface SavedRoom {
  v: 1;
  code: string;
  hostId: string | null;
  options: RoomOptions;
  seats: LobbySeat[];
  colors: number[];
  gameId: number;
  log: EngineLog | null;
  secret: string;
  lastProof: FairnessProof | null;
  ranked: { accounts: string[]; done: boolean; cup?: string } | null;
  rankedResult: RankedSeatResult[] | null;
  removed: string[];
  /** Matchmade table: the accounts it is for (D161). */
  reserved?: string[];
  clients: {
    id: string;
    name: string;
    profile?: string;
    accountId?: string;
    platform?: Platform;
    phone?: boolean;
  }[];
}

/** Quick play (D273): how long a Quick table waits for people before bots take the empty seats. */
export const QUICK_WAIT_MS = Number(process.env.QUICK_WAIT_MS ?? 45_000);
/** A full Quick table starts after this (a moment to see who's there). */
export const QUICK_FULL_MS = 3_000;
/** Quick play drops people into a started Quick game in a bot's place only this early in it. */
export const QUICK_JOIN_TURNS = 20;
export const QUICK_PLAYERS = 4;
