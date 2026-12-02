import { describe, expect, it } from 'vitest';
import { browserFamily, clientErrorLine } from './clientErrors';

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
});
