import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WEB_HEADERS, headersFile } from './cloudHeaders';

describe('the web app on Cloudflare gets the home server headers (D249)', () => {
  it('apps/web/public/_headers matches hosting.ts (if not: pnpm exec tsx apps/server/src/cloudHeaders.ts)', () => {
    expect(readFileSync(WEB_HEADERS, 'utf8')).toBe(headersFile());
  });
  it('the hashed files are cached for good, and only they set a cache rule (Cloudflare joins matching rules)', () => {
    const f = headersFile();
    expect(f).toContain('/assets/*\n  cache-control: public, max-age=31536000, immutable');
    expect(f.match(/cache-control/g)).toHaveLength(1);
    expect(f).toContain('content-security-policy-report-only:');
  });
});
