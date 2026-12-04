/**
 * Rule badges (custom matches item 3, D214): a table's rules in a few short words, so open tables and lobbies can
 * be told apart at a glance (players' top lobby request). Standard choices are left out, except the map and the
 * points to win, which every table shows.
 */
import { formatTurnSeconds } from './clock';
import { BIOMES, shelfMap, type MapKind } from '@webtan/engine';
import type { RoomOptions } from './index';

const KIND: Record<string, string> = {
  randomConstrained: 'Balanced board',
  spread: 'Spread-out board',
  fullyRandom: 'Anything-goes board',
  classic: 'Classic board',
  classicSpiral: 'Spiral board',
};

/** A map kind's name for players: a shelf map's own name, or the kind of random island. */
export function mapName(kind: MapKind): string {
  const shelf = kind.startsWith('shelf:') ? shelfMap(kind.slice(6)) : undefined;
  if (shelf) return shelf.name;
  return KIND[kind] ?? 'Board';
}

export function ruleBadges(o: RoomOptions): string[] {
  const out: string[] = [];
  if (o.ranked) out.push('Ranked');
  if (o.cup) out.push('Weekly cup');
  if (o.mapCode) out.push('Shared board');
  else {
    const shelf = o.mapKind.startsWith('shelf:') ? shelfMap(o.mapKind.slice(6)) : undefined;
    if (shelf) out.push(shelf.name);
    else {
      out.push(KIND[o.mapKind as MapKind] ?? 'Board');
      if (o.biome !== 'standard') out.push(BIOMES[o.biome]?.name ?? o.biome);
      const large = o.islandSize === 'large' || (o.islandSize === 'auto' && o.playerCount > 4);
      if (large) out.push('Large island');
    }
  }
  out.push(`First to ${o.victoryPoints}`);
  if (o.discardLimit !== 7) out.push(`Discard above ${o.discardLimit}`);
  if (o.friendlyRobber) out.push('Friendly robber');
  if (o.robberSteal === 'random') out.push('Random steals');
  if (o.robberToll) out.push('Robber toll');
  if (o.dice === 'balanced') out.push('Balanced dice');
  if (o.pairedExtremes) out.push('2 and 12 pay together');
  if (o.startingResources === 'both') out.push('Start with more');
  if (o.devCardMix) out.push('Own card deck');
  if (o.seatBidding && o.playerCount === 2) out.push('Seat bidding');
  out.push(o.turnSeconds ? `${formatTurnSeconds(o.turnSeconds)} turns` : 'No turn timer');
  if (o.cardTracker) out.push('Card tracker');
  return out;
}
