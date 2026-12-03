/**
 * Compressed copies of the built site's text files (performance pass, D209): the game's code was sent as it is,
 * about 1.7 MB of JavaScript on a first visit; Brotli makes it about a quarter of that. Each file is compressed
 * once, the first time it is asked for, and kept in memory (the built site is small and fixed until the next deploy).
 */
import { readFileSync, statSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const TEXT = /\.(js|css|html|svg|json|webmanifest|txt)$/;
type Copies = { mtime: number; br: Buffer; gz: Buffer };
const cache = new Map<string, Copies>();

/** Which encoding to send, from the browser's Accept-Encoding: Brotli first, then gzip, else none. */
export function pickEncoding(accept: string | undefined): 'br' | 'gzip' | null {
  const a = (accept ?? '').toLowerCase();
  if (/\bbr\b/.test(a)) return 'br';
  if (/\bgzip\b/.test(a)) return 'gzip';
  return null;
}

/** The compressed body for this file and encoding, or null when it should go as it is. */
export function compressed(file: string, encoding: 'br' | 'gzip' | null): Buffer | null {
  if (!encoding || !TEXT.test(file)) return null;
  const mtime = statSync(file).mtimeMs;
  let c = cache.get(file);
  if (!c || c.mtime !== mtime) {
    const raw = readFileSync(file);
    if (raw.length < 1024) return null; // not worth it
    c = {
      mtime,
      br: brotliCompressSync(raw, {
        params: {
          [constants.BROTLI_PARAM_QUALITY]: 9,
          [constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
        },
      }),
      gz: gzipSync(raw, { level: 9 }),
    };
    cache.set(file, c);
  }
  return encoding === 'br' ? c.br : c.gz;
}
