import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseDate, parseGedcom } from '../src/data/gedcom';
import { formatDate, fullName, relatives, searchPeople } from '../src/data/people';
import { redactLiving } from '../src/data/privacy';

const source = readFileSync(new URL('../src/data/sample-family.ged', import.meta.url), 'utf8');
const tree = parseGedcom(source);
const person = (id: string) => tree.people.get(id)!;

describe('parseGedcom', () => {
  it('reads names in both languages, events and links', () => {
    expect(tree.people.size).toBe(46);
    expect(fullName(person('I14'), 'he')).toBe('דוד ארגמן');
    expect(fullName(person('I14'), 'en')).toBe('David Argaman');
    expect(person('I14').birth).toMatchObject({ date: { year: 1922, month: 6, day: 5 }, place: { en: 'Haifa' } });
    const { parents, siblings, unions } = relatives(tree, person('I14'));
    expect(parents.map((p) => p.id)).toEqual(['I5', 'I8']);
    expect(siblings.map((p) => p.id)).toEqual(['I15', 'I16']);
    expect(unions[0]?.partner?.id).toBe('I17');
  });

  it('reads a MyHeritage-style name, with a byte order mark and Windows line ends', () => {
    const file = '\uFEFF0 HEAD\r\n0 @I1@ INDI\r\n1 NAME דוד /כהן/\r\n2 GIVN דוד\r\n2 SURN כהן\r\n1 DEAT Y\r\n0 TRLR';
    const parsed = parseGedcom(file).people.get('I1')!;
    expect(fullName(parsed, 'en')).toBe('דוד כהן');
    expect(parsed.living).toBe(false);
  });

  it('mends displaced brackets in Hebrew names, and leaves good ones alone', () => {
    const given = (name: string) => parseGedcom(`0 @I1@ INDI\n1 NAME ${name} /כהן/`).people.get('I1')!.given.he;
    expect(given('(דן (דני')).toBe('דן (דני)');
    expect(given('דן (דני)')).toBe('דן (דני)');
  });

  it('ignores links to people who are not in the file', () => {
    const parsed = parseGedcom('0 @I1@ INDI\n1 NAME A /B/\n0 @F1@ FAM\n1 HUSB @I1@\n1 CHIL @I9@');
    expect(parsed.families.get('F1')?.children).toEqual([]);
  });

  it('refuses a file with no people', () => {
    expect(() => parseGedcom('hello')).toThrow();
  });
});

describe('dates', () => {
  it.each([
    ['12 FEB 1939', '12 February 1939'],
    ['JUL 1950', 'July 1950'],
    ['ABT 1901', 'about 1901'],
    ['BET 1890 AND 1895', '1890–1895'],
    ['@#DHEBREW@ 24 KSL 5783', '24 KSL 5783'],
    ['12.2.1939', '12.2.1939'],
  ])('shows %s as %s', (raw, shown) => {
    expect(formatDate(parseDate(raw)!, 'en')).toBe(shown);
  });

  it('never takes a Hebrew year for a Gregorian one', () => {
    expect(parseDate('@#DHEBREW@ 24 KSL 5783')?.year).toBeUndefined();
  });
});

describe('redactLiving', () => {
  const shown = redactLiving(tree);

  it('leaves only name, sex and links for everyone without a recorded death', () => {
    const living = [...shown.people.values()].filter((p) => p.living);
    expect(living.length).toBeGreaterThan(0);
    for (const p of living) {
      expect(p.redacted).toBe(true);
      expect(p.birth ?? p.death ?? p.occupation).toBeUndefined();
    }
    // No dates at all in the file: still treated as living.
    expect(shown.people.get('I23')?.redacted).toBe(true);
  });

  it('never lets a photo of someone who may be living through', () => {
    const photo = { portrait: 'face.jpg', photos: [{ src: 'full.jpg', caption: {} }] };
    const people = new Map([...tree.people].map(([id, p]) => [id, { ...p, ...photo }]));
    for (const p of redactLiving({ ...tree, people }).people.values()) {
      expect(Boolean(p.portrait ?? p.photos)).toBe(!p.living);
    }
  });

  it('hides a marriage while either partner may be living', () => {
    expect(shown.families.get('F14')?.marriage).toBeUndefined();
    expect(shown.families.get('F8')?.marriage?.date?.year).toBe(1949);
  });

  it('keeps the details of people who have died', () => {
    expect(shown.people.get('I14')).toEqual(person('I14'));
  });
});

describe('searchPeople', () => {
  const find = (query: string) => searchPeople(tree.people.values(), query).map((p) => p.id);
  it('finds by the start of any name, in either language', () => {
    expect(find('ארג דו')).toEqual(['I14']);
    expect(find('david')).toEqual(['I14']);
    expect(find('  ')).toEqual([]);
  });
});
