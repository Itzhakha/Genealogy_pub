import type { FamilyTree, LifeEvent, Person, Place } from '../data/types';

export type StopKind = 'born' | 'lived' | 'married' | 'died' | 'buried';

/** One recorded event of one person, at a place with a known position. */
export type Stop = { person: Person; kind: StopKind; place: MappedPlace; year?: number };
export type MappedPlace = Place & { at: [number, number] };

export type Move = { person: Person; from: MappedPlace; to: MappedPlace; year?: number };
/** Everyone who moved between the same two places, in the same direction. */
export type MoveRoute = { key: string; from: MappedPlace; to: MappedPlace; moves: Move[]; firstYear?: number };
export type PlaceVisits = { key: string; place: MappedPlace; stops: Stop[] };

/** Positions are compared rather than names, so different spellings of a place meet. */
export const placeKey = (place: MappedPlace) => place.at.map((n) => n.toFixed(2)).join('_');

/** The person's recorded places in order of time. */
export function journeyOf(tree: FamilyTree, person: Person): Stop[] {
  const stops: Stop[] = [];
  const add = (kind: StopKind, event?: LifeEvent) => {
    const place = event?.place;
    if (place?.at) stops.push({ person, kind, place: { ...place, at: place.at }, year: event?.date?.year });
  };
  add('born', person.birth);
  for (const residence of person.residences) add('lived', residence);
  for (const id of person.families) add('married', tree.families.get(id)!.marriage);
  add('died', person.death);
  // A grave tells where a life ended only when the place of death is unknown.
  if (!person.death?.place) add('buried', { place: person.burial?.place, date: person.death?.date });

  // Birth comes first and death last even when they have no year.
  const rank = (stop: Stop) => (stop.kind === 'born' ? 0 : stop.kind === 'died' || stop.kind === 'buried' ? 2 : 1);
  const year = (stop: Stop) => stop.year ?? Number.MAX_SAFE_INTEGER;
  return stops.sort((a, b) => rank(a) - rank(b) || year(a) - year(b));
}

export function movesOf(journey: Stop[]): Move[] {
  return journey.flatMap((stop, index) => {
    const before = journey[index - 1];
    if (!before || placeKey(before.place) === placeKey(stop.place)) return [];
    return [{ person: stop.person, from: before.place, to: stop.place, year: stop.year }];
  });
}

/** Something without a year is only known to have happened by the end. */
const happenedBy = (year: number | undefined, limit: number) => (year ?? Infinity) <= limit;

/** Pass Infinity as the limit to include events without a year. */
export function routesUntil(moves: Move[], limit: number): MoveRoute[] {
  const routes = new Map<string, MoveRoute>();
  for (const move of moves) {
    if (!happenedBy(move.year, limit)) continue;
    const key = `${placeKey(move.from)}>${placeKey(move.to)}`;
    const route = routes.get(key) ?? { key, from: move.from, to: move.to, moves: [] };
    route.moves.push(move);
    if (move.year !== undefined) route.firstYear = Math.min(move.year, route.firstYear ?? Infinity);
    routes.set(key, route);
  }
  return [...routes.values()].sort((a, b) => (a.firstYear ?? Infinity) < (b.firstYear ?? Infinity) ? -1 : 1);
}

export function placesUntil(stops: Stop[], limit: number): PlaceVisits[] {
  const places = new Map<string, PlaceVisits>();
  for (const stop of stops) {
    if (!happenedBy(stop.year, limit)) continue;
    const key = placeKey(stop.place);
    const visits = places.get(key) ?? { key, place: stop.place, stops: [] };
    visits.stops.push(stop);
    places.set(key, visits);
  }
  return [...places.values()];
}

/** The area most events belong to, so that one distant place does not shrink all the others. */
export function mainArea(stops: Stop[]): MappedPlace[] {
  const middle = (axis: 0 | 1) => {
    const values = stops.map((stop) => stop.place.at[axis]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)]!;
  };
  const centre = [middle(0), middle(1)];
  const distance = ({ place }: Stop) => Math.hypot(place.at[0] - centre[0]!, place.at[1] - centre[1]!);
  const nearestFirst = [...stops].sort((a, b) => distance(a) - distance(b));
  return nearestFirst.slice(0, Math.ceil(stops.length * 0.95)).map((stop) => stop.place);
}

export const countPeople = (items: { person: Person }[]) =>
  new Set(items.map(({ person }) => person.id)).size;
