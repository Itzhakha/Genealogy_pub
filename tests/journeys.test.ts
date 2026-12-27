import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseGedcom } from '../src/data/gedcom';
import { redactLiving } from '../src/data/privacy';
import { journeyOf, mainArea, movesOf, placesUntil, routesUntil } from '../src/map/journeys';
import { placeLabels } from '../src/map/labels';

const full = parseGedcom(readFileSync(new URL('../src/data/sample-family.ged', import.meta.url), 'utf8'));
const tree = redactLiving(full);
const journey = (id: string) => journeyOf(tree, tree.people.get(id)!);
const allMoves = [...tree.people.keys()].flatMap((id) => movesOf(journey(id)));

describe('journeys', () => {
  it('puts a life in order and finds the moves', () => {
    expect(journey('I5').map(({ kind, year }) => [kind, year])).toEqual([
      ['born', 1895], ['lived', 1919], ['married', 1920], ['died', 1967],
    ]);
    const moves = movesOf(journey('I5'));
    expect(moves.map(({ from, to, year }) => [from.en, to.en, year])).toEqual([
      ['Thessaloniki, Greece', 'Haifa', 1919],
    ]);
  });

  it('keeps a move away and back', () => {
    expect(movesOf(journey('I14')).map(({ to, year }) => [to.en, year])).toEqual([
      ['Jerusalem', 1951], ['Haifa', 1955],
    ]);
  });

  it('shows no place of anyone who may be living', () => {
    for (const person of tree.people.values()) {
      if (person.living) expect(journeyOf(tree, person)).toEqual([]);
    }
  });

  it('groups people on the same route, and respects the year', () => {
    const key = ({ from, to }: { from: { en?: string }; to: { en?: string } }) => `${from.en} > ${to.en}`;
    const by1920 = routesUntil(allMoves, 1920).map(key);
    expect(by1920).toContain('Thessaloniki, Greece > Haifa');
    expect(by1920).not.toContain('Haifa > Beersheba');
    const all = routesUntil(allMoves, Infinity);
    expect(all.flatMap((route) => route.moves)).toHaveLength(allMoves.length);
  });

  it('counts an event without a year only in the full picture', () => {
    const undated = [{ ...journey('I5')[0]!, year: undefined }];
    expect(placesUntil(undated, 2000)).toEqual([]);
    expect(placesUntil(undated, Infinity)).toHaveLength(1);
  });
});

describe('mainArea', () => {
  it('leaves out one far place among many', () => {
    const near = Array.from({ length: 30 }, () => journey('I5')[1]!);
    const far = { ...near[0]!, place: { en: 'Far away', at: [-110, 34] as [number, number] } };
    expect(mainArea([...near, far]).some((place) => place.en === 'Far away')).toBe(false);
    expect(mainArea([near[0]!, far])).toHaveLength(2);
  });
});

describe('placeLabels', () => {
  it('moves a label off a neighbour, and drops one with no room', () => {
    const dot = (key: string, x: number, y: number) => ({ key, x, y, radius: 6, width: 60 });
    const placed = placeLabels([dot('a', 0, 0), dot('b', 30, 0)]);
    expect(placed.get('a')!.x).toBeLessThan(0);
    expect(placed.get('b')!.x).toBeGreaterThan(30);
    const crowd = Array.from({ length: 12 }, (_, i) => dot(String(i), i, 0));
    expect(placeLabels(crowd).size).toBeLessThan(12);
  });
});
