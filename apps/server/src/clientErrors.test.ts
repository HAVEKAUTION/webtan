import { describe, expect, it } from 'vitest';
import { browserFamily, cspLine, clientErrorLine } from './clientErrors';

describe('browser error reports (D168)', () => {
  it('keeps the error, never personal data, and trims long text', () => {
    const line = clientErrorLine(
      {
        message: 'x'.repeat(900),
        stack: 'at a\nat b',
        where: 'board',
        version: '1.2',
        name: 'Sam',
        email: 'a@b',
      },
      'Mozilla/5.0 (iPhone) Version/17 Mobile Safari/604.1',
    )!;
    const o = JSON.parse(line);
    expect(o.message).toHaveLength(500);
    expect(o.browser).toBe('safari-mobile');
    expect(Object.keys(o).sort()).toEqual(['at', 'browser', 'message', 'stack', 'version', 'where']);
    expect(clientErrorLine({ message: '' }, '')).toBeNull();
    expect(browserFamily('Mozilla/5.0 Chrome/120 Discord/1')).toBe('discord');
  });

  it('CSP reports (D244): the rule and only the origin of what would be blocked', () => {
    const line = cspLine(
      {
        'csp-report': {
          'effective-directive': 'connect-src',
          'blocked-uri': 'https://evil.example/t?code=ABCDE',
        },
      },
      'Mozilla/5.0 Chrome/1',
    )!;
    const v = JSON.parse(line) as { message: string; where: string };
    expect(v.message).toBe('CSP would block connect-src: https://evil.example');
    expect(v.where).toBe('csp');
    expect(
      JSON.parse(
        cspLine({ 'csp-report': { 'violated-directive': 'script-src', 'blocked-uri': 'inline' } }, '')!,
      ).message,
    ).toContain('script-src: inline');
    expect(cspLine({}, '')).toBeNull();
  });
});
