import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyEdits, dateFields, dateFrom, knownPlaces } from '../src/data/edits';
import { parseGedcom } from '../src/data/gedcom';
import { redactLiving } from '../src/data/privacy';
import { lifetimesOf } from '../src/timeline/lifetimes';
import { layoutTree } from '../src/tree/layout';

const file = parseGedcom(readFileSync(new URL('../src/data/sample-family.ged', import.meta.url), 'utf8'));
const tree = redactLiving(file);
const living = [...tree.people.values()].find((person) => person.living)!;

describe('applyEdits', () => {
  it('changes only what was edited, and leaves the original alone', () => {
    const original = tree.people.get('I14')!;
    const edited = applyEdits(tree, { people: { I14: { notes: 'A story', birth: null } }, families: {} });
    expect(edited.people.get('I14')).toEqual({ ...original, notes: 'A story', birth: undefined });
    expect(original.birth).toBeDefined();
    expect(edited.people.get('I5')).toBe(tree.people.get('I5'));
  });

  it('ignores edits to people who are no longer in the file', () => {
    expect(applyEdits(tree, { people: { gone: { notes: 'x' } }, families: { gone: { divorced: true } } })).toEqual(tree);
  });

  it('keeps someone marked as possibly living until a death is recorded', () => {
    const birth = { date: dateFrom({ day: '', month: '', year: '1930', about: false }) as never };
    const edit = (living: boolean) => applyEdits(tree, { people: { [id]: { birth, living } }, families: {} });
    const { id } = living;
    expect(edit(true).people.get(id)?.redacted).toBe(true);
    expect(lifetimesOf(edit(true)).some(({ person }) => person.id === id)).toBe(false);
    expect(edit(false).people.get(id)?.redacted).toBeUndefined();
    expect(lifetimesOf(edit(false)).some(({ person }) => person.id === id)).toBe(true);
  });
});

describe('date fields', () => {
  const fields = (day: string, month: string, year: string, about = false) => ({ day, month, year, about });

  it('reads whole and partial dates, and shows them again unchanged', () => {
    for (const sample of [fields('12', '2', '1939'), fields('', '9', '1950'), fields('', '', '1922', true)]) {
      const date = dateFrom(sample);
      expect(date).toMatchObject({ year: Number(sample.year) });
      expect(dateFields(date as never)).toEqual(sample);
    }
    expect(dateFrom(fields('', '', ''))).toBeUndefined();
  });

  it('refuses dates that do not exist', () => {
    expect(dateFrom(fields('29', '2', '1940'))).toMatchObject({ day: 29 });
    for (const bad of [['31', '2', '1939'], ['29', '2', '1939'], ['5', '', '1939'], ['5', '3', ''], ['', '', '39'], ['x', '1', '1939']]) {
      expect(dateFrom(fields(bad[0]!, bad[1]!, bad[2]!))).toBe('invalid');
    }
  });
});

it('finds the position of a place that is already in the tree', () => {
  const place = file.people.get('I14')!.birth!.place!;
  expect(knownPlaces(file).get(place.en!)?.at).toEqual(place.at);
});

it('reads divorces and marks them between the right partners', () => {
  expect(tree.families.get('F4')?.divorced).toBe(true);
  expect(parseGedcom('0 @A@ INDI\n0 @F@ FAM\n1 HUSB @A@\n1 DIV N').families.get('F')?.divorced).toBeUndefined();
  const { cards, divorces } = layoutTree(tree, 'I7', 'descendants', new Set());
  const [husband, former, current] = ['I7', 'I10', 'I11'].map((id) => cards.find((card) => card.personId === id)!);
  expect(divorces).toHaveLength(1);
  expect(divorces[0]!.x).toBeGreaterThan(husband!.x);
  expect(divorces[0]!.x).toBeLessThan(former!.x);
  expect(former!.x).toBeLessThan(current!.x);
});
