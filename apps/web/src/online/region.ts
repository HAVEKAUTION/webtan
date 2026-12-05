/** The broad region (from the time zone, never the location) and this visit's anonymous id; shared by activity.ts and watch.ts (D271). */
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

export function visitorId(): string {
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
