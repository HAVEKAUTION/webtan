import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { classicMap, createGame, resolveMap, viewFor } from '@webtan/engine';
import { StealDialog } from './dialogs';

describe('StealDialog (owner: pick a player to rob, not a building)', () => {
  const s = createGame({}, resolveMap(classicMap(), 'steal-ui'), 'steal-ui');
  s.players[1]!.resources = { lumber: 2, brick: 1, wool: 0, grain: 0, ore: 3 };
  const view = viewFor(s, 0);
  const html = (cands: number[]) =>
    renderToStaticMarkup(
      <StealDialog
        view={view}
        candidates={cands}
        names={(p) => `P${p}`}
        onSteal={() => {}}
        onRandom={() => {}}
      />,
    );

  it('lists each candidate with only public counts, never which cards', () => {
    const out = html([1, 2]);
    expect(out).toContain('P1');
    expect(out).toContain('P2');
    expect(out).not.toContain('P3');
    expect(out).toMatch(/Cards in hand[^]*?6/);
    expect(out).not.toMatch(/Ore|Lumber|Brick/);
  });

  it('offers "Leave it to chance" only when there is a real choice', () => {
    expect(html([1, 2])).toContain('Leave it to chance');
    expect(html([1])).not.toContain('Leave it to chance');
  });
});
