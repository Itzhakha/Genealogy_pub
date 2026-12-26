import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseGedcom } from '../src/data/gedcom';
import { branchesOf, countGenerations, descendantsOf } from '../src/data/overview';
import { redactLiving } from '../src/data/privacy';
import { parseRoute } from '../src/route';
import { aliveIn, countAlive, fullestYear, lifetimesOf } from '../src/timeline/lifetimes';

const source = readFileSync(new URL('../src/data/sample-family.ged', import.meta.url), 'utf8');
const tree = redactLiving(parseGedcom(source));

const small = parseGedcom(
  [
    '0 @A@ INDI', '1 BIRT', '2 DATE 1900', '1 DEAT', '2 DATE 1970', '1 FAMS @F@',
    '0 @B@ INDI', '1 BIRT', '2 DATE 1930', '1 DEAT Y', '1 FAMC @F@',
    '0 @C@ INDI', '1 DEAT', '2 DATE 1950', '1 FAMC @F@',
    '0 @F@ FAM', '1 HUSB @A@', '1 CHIL @B@', '1 CHIL @C@',
  ].join('\n'),
);

describe('timeline', () => {
  it('leaves out anyone who may be living', () => {
    expect(lifetimesOf(tree).length).toBeGreaterThan(5);
    expect(lifetimesOf(tree).some(({ person }) => person.living)).toBe(false);
  });

  it('does not claim that someone was alive when an end is not recorded', () => {
    const [a, b, c] = ['A', 'B', 'C'].map((id) => lifetimesOf(small).find(({ person }) => person.id === id)!);
    expect([1899, 1900, 1970, 1971].map((year) => aliveIn(a!, year))).toEqual(['no', 'yes', 'yes', 'no']);
    expect([1929, 1930, 1940].map((year) => aliveIn(b!, year))).toEqual(['no', 'yes', 'unknown']);
    expect([1940, 1950, 1951].map((year) => aliveIn(c!, year))).toEqual(['unknown', 'yes', 'no']);
  });

  it('opens on the year with the most people', () => {
    const lifetimes = lifetimesOf(tree);
    const best = countAlive(lifetimes, fullestYear(lifetimes));
    for (let year = 1850; year < 2030; year++) expect(countAlive(lifetimes, year)).toBeLessThanOrEqual(best);
  });
});

describe('overview', () => {
  it('finds grandparents as branches, and counts who descends from them', () => {
    const branches = branchesOf(tree, 'I14');
    expect(branches.length).toBeGreaterThan(0);
    for (const { couple, descendants } of branches) {
      expect(couple.length).toBeGreaterThan(0);
      expect(descendants).toBeGreaterThan(1);
    }
    expect(descendantsOf(small, small.people.get('A')!)).toEqual(new Set(['B', 'C']));
    expect(branchesOf(small, 'A')).toEqual([]);
  });

  it('counts generations', () => {
    expect(countGenerations(small)).toBe(2);
  });
});

it('opens the home page unless the address names another', () => {
  expect(parseRoute('')).toEqual({ page: 'home' });
  expect(parseRoute('#nonsense')).toEqual({ page: 'home' });
  expect(parseRoute('#tree')).toEqual({ page: 'tree' });
  expect(parseRoute('#tree-I5')).toEqual({ page: 'tree', id: 'I5' });
  expect(parseRoute('#timeline')).toEqual({ page: 'timeline' });
});
