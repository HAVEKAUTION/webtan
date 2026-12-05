/**
 * "Who's on right now" for the main menu (owner 2026-12-01: find players near you, and by activity). The region is
 * a broad guess from the device's time zone, never its location. The visitor id is random and anonymous; the server
 * forgets it after two minutes (apps/server/src/activity.ts).
 */
import { apiBase } from '../discord/discord';
import { useEffect, useState } from 'react';

export type Region = 'oce' | 'asia' | 'eu' | 'africa' | 'na' | 'sa';
export const REGION_NAMES: Record<Region, string> = {
  oce: 'Oceania',
  asia: 'Asia',
  eu: 'Europe',
  africa: 'Africa',
  na: 'North America',
  sa: 'South America',
};

const SOUTH_AMERICA =
  /^America\/(Sao_Paulo|Argentina|Buenos_Aires|Santiago|Lima|Bogota|Caracas|Montevideo|Asuncion|La_Paz|Guayaquil|Cayenne|Paramaribo|Guyana|Recife|Fortaleza|Manaus|Belem|Bahia)/;

/** Time zone (e.g. "Australia/Adelaide") to a broad region. */
export function regionOf(timeZone: string): Region {
  if (/^(Australia|Pacific)\//.test(timeZone)) return 'oce';
  if (/^(Asia|Indian)\//.test(timeZone)) return 'asia';
  if (/^Africa\//.test(timeZone)) return 'africa';
  if (SOUTH_AMERICA.test(timeZone)) return 'sa';
  if (/^(America|Canada|US)\//.test(timeZone)) return 'na';
  return 'eu';
}

export function myRegion(): Region {
  try {
    return regionOf(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '');
  } catch {
    return 'eu';
  }
}

function visitorId(): string {
  try {
    let v = sessionStorage.getItem('webtan.visitor');
    if (!v) {
      v = crypto.randomUUID().replace(/-/g, '');
      sessionStorage.setItem('webtan.visitor', v);
    }
    return v;
  } catch {
    return 'anonymous0';
  }
}

export interface Activity {
  online: number;
  inRegion: number;
  playing: number;
  region: Region;
}

/** Polls every 30 s while mounted; null when the game server can't be reached (offline play still works). */
export function useActivity(): Activity | null {
  const [a, setA] = useState<Activity | null>(null);
  useEffect(() => {
    const region = myRegion();
    let alive = true;
    const check = () =>
      fetch(`${apiBase()}/api/activity?region=${region}&v=${visitorId()}`)
        .then((r) => (r.ok ? (r.json() as Promise<Omit<Activity, 'region'>>) : null))
        .then((d) => alive && setA(d && typeof d.online === 'number' ? { ...d, region } : null))
        .catch(() => alive && setA(null));
    void check();
    // skipped while the page is hidden (D269: requests count against the free hosting allowance)
    const t = setInterval(() => !document.hidden && check(), 30_000);
    const onShow = () => !document.hidden && check();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, []);
  return a;
}
