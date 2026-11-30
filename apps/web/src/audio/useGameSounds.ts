/** Plays the table's sounds: music + ambience while a game is open, and one effect per fresh event batch. */
import { useEffect, useRef } from 'react';
import type { FeedItem } from '../session/types';
import { eventSound, sound } from './sound';

export function useGameSounds(feed: FeedItem[] | undefined) {
  useEffect(() => {
    sound.ambience(true);
    sound.setMusic('default');
    return () => sound.setMusic(null);
  }, []);
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (!feed?.length) return;
    const last = feed[feed.length - 1]!.id;
    // The first time we see the feed (a loaded or resumed game) everything is old: stay quiet.
    if (seen.current === null) {
      seen.current = last;
      return;
    }
    const fresh = feed.filter((f) => f.id > seen.current! && f.at > 0);
    seen.current = last;
    // One of each kind per batch, so a roll that pays four players is one rustle, not four.
    const kinds = new Set(fresh.map((f) => eventSound(f.event)).filter((s) => s !== null));
    let delay = 0;
    for (const k of kinds) {
      setTimeout(() => sound.play(k), delay);
      delay += 120;
    }
  }, [feed]);
}
