import { describe, expect, it } from 'vitest';
import { passkeyBlocker, passkeyErrorText } from './account';

const page = (secure: boolean, host: string, hasPasskeys = true) => ({ secure, host, hasPasskeys });

describe('passkeys explain themselves (owner 2026-12-01: failed from another device over http)', () => {
  it('works on https and on this computer', () => {
    expect(passkeyBlocker(page(true, 'webtan.example.ts.net'))).toBeNull();
    expect(passkeyBlocker(page(true, 'localhost'))).toBeNull();
    expect(passkeyBlocker(page(true, '127.0.0.1'))).toBeNull();
  });
  it('plain http from another device says what to do', () => {
    const why = passkeyBlocker(page(false, '192.168.1.20'))!;
    expect(why).toMatch(/https:\/\//);
    expect(why).toMatch(/pnpm share/);
  });
  it('a number address is named', () => {
    expect(passkeyBlocker(page(true, '192.168.1.20'))).toMatch(/192\.168\.1\.20/);
  });
  it('a browser without passkeys is told so', () => {
    expect(passkeyBlocker(page(true, 'localhost', false))).toMatch(/browser/);
  });
  it('browser errors come out in plain words', () => {
    const err = (name: string) => Object.assign(new Error('raw'), { name });
    expect(passkeyErrorText(err('NotAllowedError'))).toMatch(/closed or timed out/);
    expect(passkeyErrorText(err('AbortError'))).toBe('Cancelled.');
    expect(passkeyErrorText(err('InvalidStateError'))).toMatch(/already has a passkey/);
    expect(passkeyErrorText(err('NotSupportedError'))).toMatch(/can't make passkeys/);
  });
});
