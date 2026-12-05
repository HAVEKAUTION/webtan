/**
 * "Who's on right now" for the main menu (owner 2026-12-01: find players near you, and by activity). The region is
 * a broad guess from the device's time zone, never its location. The visitor id is random and anonymous; the server
 * forgets it after two minutes (apps/server/src/activity.ts).
 */
import { apiBase } from '../discord/discord';
import { useEffect, useState } from 'react';
import { watch } from './watch';

import { myRegion, visitorId } from './region';
export { REGION_NAMES, myRegion, regionOf, type Region } from './region';
import type { Region } from './region';

export interface Activity {
  online: number;
  inRegion: number;
  playing: number;
  region: Region;
}

/** Polls every 30 s while mounted; null when the game server can't be reached (offline play still works). */
export function useActivity(): Activity | null {
  const [a, setA] = useState<Activity | null>(() => {
    const l = watch.lastActivity;
    return l ? { online: l.online, inRegion: l.inRegion, playing: l.playing, region: myRegion() } : null;
  });
  useEffect(() => {
    const region = myRegion();
    let alive = true;
    const check = () =>
      fetch(`${apiBase()}/api/activity?region=${region}&v=${visitorId()}`)
        .then((r) => (r.ok ? (r.json() as Promise<Omit<Activity, 'region'>>) : null))
        .then((d) => alive && setA(d && typeof d.online === 'number' ? { ...d, region } : null))
        .catch(() => alive && setA(null));
    // the counts arrive over the watch connection (D271); ask ourselves only while it is down, never while hidden
    const off = watch.on((m) => {
      if (m.t === 'activity' && alive)
        setA({ online: m.online, inRegion: m.inRegion, playing: m.playing, region });
    });
    if (!watch.isOpen()) void check();
    const t = setInterval(() => !document.hidden && !watch.isOpen() && check(), 30_000);
    const onShow = () => !document.hidden && !watch.isOpen() && check();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      alive = false;
      off();
      clearInterval(t);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, []);
  return a;
}
