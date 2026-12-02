import { describe, expect, it } from 'vitest';
import { AccountStore, newAccountId } from './store';
import { REPORTS_PER_DAY, Reports, readOwners } from './reports';

const key = (id: string) => ({
  id,
  publicKey: new Uint8Array([1, 2, 3]),
  counter: 0,
  transports: ['internal'],
});
function people() {
  const store = new AccountStore(':memory:');
  const make = (name: string) => store.create(newAccountId(), name, key(`k-${name}`)).account;
  return { store, reports: new Reports(store.db), ann: make('Ann'), bad: make('Badname'), cat: make('Cat') };
}

describe('reporting players (RELEASE_PLAN 1.6, D163)', () => {
  it('a report reaches the owner list, once per reporter and player a day', () => {
    const { reports, ann, bad } = people();
    expect(reports.add(ann.id, bad.id, 'name', 'rude name')).toBeNull();
    expect(reports.add(ann.id, bad.id, 'name', 'again')).toBeNull();
    const open = reports.open();
    expect(open).toHaveLength(1);
    expect(open[0]!.target.name).toBe('Badname');
    expect(open[0]!.reporter.name).toBe('Ann');
  });

  it('refuses reporting yourself, unknown reasons, and floods', () => {
    const { store, reports, ann } = people();
    expect(reports.add(ann.id, ann.id, 'name', '')).toMatch(/yourself/);
    const other = store.create(newAccountId(), 'Zed', key('kz')).account;
    expect(reports.add(ann.id, other.id, 'because', '')).toMatch(/reason/);
    for (let i = 0; i < REPORTS_PER_DAY; i++) {
      const t = store.create(newAccountId(), `T${i}`, key(`kt${i}`)).account;
      expect(reports.add(ann.id, t.id, 'abuse', '')).toBeNull();
    }
    expect(reports.add(ann.id, other.id, 'abuse', '')).toMatch(/tomorrow/);
  });

  it("the owner's actions: reset a name, ban from ranked (closing every report about them), lift the ban", () => {
    const { store, reports, ann, bad, cat } = people();
    reports.add(ann.id, bad.id, 'name', '');
    reports.add(cat.id, bad.id, 'cheating', '');
    const [first] = reports.open();
    expect(first!.target.reports).toBe(2);
    expect(reports.act(first!.id, 'resetName', store)).toBeNull();
    expect(store.get(bad.id)!.name).not.toBe('Badname');
    expect(reports.open()).toHaveLength(0);
    reports.add(ann.id, cat.id, 'cheating', '');
    const [r] = reports.open();
    reports.act(r!.id, 'rankedBan', store);
    expect(reports.rankedBanned(cat.id)).toBe(true);
    reports.add(bad.id, cat.id, 'other', '');
    reports.act(reports.open()[0]!.id, 'rankedUnban', store);
    expect(reports.rankedBanned(cat.id)).toBe(false);
  });

  it('owners come from the server setting', () => {
    expect(readOwners(' abcd1234, EFGH5678 ,')).toEqual(new Set(['ABCD1234', 'EFGH5678']));
    expect(readOwners(undefined).size).toBe(0);
  });
});
