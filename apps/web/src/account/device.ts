/** This page's id for one place at a time (D252); its own module so watch.ts can use it without a loop (D271). */
let device = '';

/** This page's id (one per tab or Discord launch), kept for reloads of the same tab. */
export function deviceId(): string {
  if (device) return device;
  try {
    device = sessionStorage.getItem('webtan.device') ?? '';
  } catch {
    /* storage blocked */
  }
  if (!/^[\w-]{16,64}$/.test(device)) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    device = 'd-' + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    try {
      sessionStorage.setItem('webtan.device', device);
    } catch {
      /* this visit only */
    }
  }
  return device;
}
