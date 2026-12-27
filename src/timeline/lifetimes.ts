import type { FamilyTree, Person } from '../data/types';

/** How far a bar runs on when its other end is not recorded. */
export const FADE_YEARS = 15;

export type Lifetime = {
  person: Person;
  birth?: number;
  death?: number;
  /** Ends of the drawn bar, including any faded part. */
  from: number;
  to: number;
};

/** Everyone deceased with a recorded year of birth or death, oldest first. */
export function lifetimesOf(tree: FamilyTree): Lifetime[] {
  return [...tree.people.values()]
    .filter((person) => !person.living)
    .flatMap((person): Lifetime[] => {
      const birth = person.birth?.date?.year;
      const death = person.death?.date?.year;
      if (birth === undefined && death === undefined) return [];
      return [{ person, birth, death, from: birth ?? death! - FADE_YEARS, to: death ?? birth! + FADE_YEARS }];
    })
    .sort((a, b) => a.from - b.from || a.to - b.to);
}

/** Whether the person was alive in a year. "unknown" when the record does not say. */
export function aliveIn({ birth, death }: Lifetime, year: number): 'yes' | 'no' | 'unknown' {
  if (birth !== undefined && year < birth) return 'no';
  if (death !== undefined && year > death) return 'no';
  if (year === birth || year === death) return 'yes';
  return birth !== undefined && death !== undefined ? 'yes' : 'unknown';
}

export const countAlive = (lifetimes: Lifetime[], year: number) =>
  lifetimes.filter((lifetime) => aliveIn(lifetime, year) === 'yes').length;

/** The first year in which the most people are known to have been alive. */
export function fullestYear(lifetimes: Lifetime[]): number {
  let best = { year: lifetimes[0]?.from ?? 0, count: 0 };
  for (const { from: year } of lifetimes) {
    const count = countAlive(lifetimes, year);
    if (count > best.count) best = { year, count };
  }
  return best.year;
}
