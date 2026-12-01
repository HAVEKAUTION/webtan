import { describe, expect, it } from 'vitest';
import { fragment, vertex } from './water';

// WebGL 2 shaders (GLSL ES 3.00) refuse these as names; a mistake here blanks the whole sea (2026-12-01: "patch").
const RESERVED = [
  'patch',
  'sample',
  'input',
  'output',
  'filter',
  'active',
  'common',
  'partition',
  'superp',
  'resource',
  'noperspective',
  'subroutine',
  'buffer',
  'shared',
  'coherent',
  'volatile',
  'restrict',
  'readonly',
  'writeonly',
  'half',
  'fixed',
  'unsigned',
  'cast',
  'namespace',
  'using',
  'template',
  'class',
  'union',
  'enum',
  'typedef',
  'goto',
  'switch',
  'default',
  'inline',
  'noinline',
  'public',
  'static',
  'extern',
  'external',
  'interface',
  'long',
  'short',
  'double',
  'sizeof',
  'packed',
  'row_major',
  'hvec2',
  'dvec2',
  'fvec2',
  'texture',
];

describe('water shaders use no reserved words', () => {
  for (const [name, src] of [
    ['vertex', vertex],
    ['fragment', fragment],
  ] as const)
    it(name, () => {
      const declared = [...src.matchAll(/\b(?:float|vec[234]|int|bool|mat[234])\s+([A-Za-z_]\w*)/g)].map(
        (m) => m[1],
      );
      expect(declared.filter((n) => RESERVED.includes(n!))).toEqual([]);
    });
});
