import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { compressed, pickEncoding } from './compress';

describe('compressed site files (performance pass, D209)', () => {
  it('prefers Brotli, then gzip, else none', () => {
    expect(pickEncoding('gzip, deflate, br, zstd')).toBe('br');
    expect(pickEncoding('gzip, deflate')).toBe('gzip');
    expect(pickEncoding(undefined)).toBeNull();
  });
  it('compresses code to a fraction and gives back exactly the file; leaves pictures and tiny files alone', () => {
    const dir = mkdtempSync(join(tmpdir(), 'webtan-compress-'));
    const js = join(dir, 'a.js');
    const text = 'export const board = [' + Array.from({ length: 4000 }, (_, i) => i % 19).join(',') + '];\n';
    writeFileSync(js, text);
    const br = compressed(js, 'br')!;
    expect(br.length).toBeLessThan(text.length / 4);
    expect(brotliDecompressSync(br).toString()).toBe(text);
    expect(gunzipSync(compressed(js, 'gzip')!).toString()).toBe(text);
    writeFileSync(join(dir, 'p.png'), text);
    expect(compressed(join(dir, 'p.png'), 'br')).toBeNull();
    writeFileSync(join(dir, 'tiny.js'), 'x');
    expect(compressed(join(dir, 'tiny.js'), 'br')).toBeNull();
    expect(compressed(js, null)).toBeNull();
  });
});
