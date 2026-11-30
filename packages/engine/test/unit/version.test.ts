import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '../../src';

describe('engine package', () => {
  it('exports a semver version string', () => {
    expect(ENGINE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
