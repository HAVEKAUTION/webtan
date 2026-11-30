import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { fairSeed, sha256, verifyFairness } from '../src';

describe('sha256 (provable fairness)', () => {
  it('matches the standard test vectors', () => {
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('agrees with node:crypto on many lengths, including non-ASCII', () => {
    for (let n = 0; n < 200; n += 7) {
      const s = 'Webtan ✓ hex 🎲 '.repeat(n).slice(0, n);
      expect(sha256(s)).toBe(createHash('sha256').update(s).digest('hex'));
    }
  });

  it('a fair game verifies; any tampering is caught', () => {
    const secret = 'server-secret';
    const entropies = ['alice-rand', 'bob-rand'];
    const proof = { gameId: 1, commit: sha256(secret), secret, entropies };
    const seed = fairSeed(secret, ['bob-rand', 'alice-rand']); // order does not matter
    expect(verifyFairness(proof, seed, 'alice-rand').ok).toBe(true);
    expect(verifyFairness({ ...proof, secret: 'other' }, seed, null).ok).toBe(false);
    expect(verifyFairness(proof, fairSeed('other', entropies), null).ok).toBe(false);
    expect(verifyFairness({ ...proof, entropies: ['bob-rand'] }, seed, 'alice-rand').ok).toBe(false);
  });
});
