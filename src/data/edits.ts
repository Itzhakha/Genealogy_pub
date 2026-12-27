import { parseDate } from './gedcom';
import type { FamilyTree, LifeEvent, PartialDate, Person, Place, Text } from './types';

/** Fields that the edit form can change. A missing field was not changed; null was cleared. */
export type PersonEdit = {
  given?: Text;
  surname?: Text;
  living?: boolean;
  birth?: LifeEvent | null;
  death?: LifeEvent | null;
  burial?: LifeEvent | null;
  occupation?: string | null;
  notes?: string | null;
};
export type FamilyEdit = { divorced?: boolean };
export type Edits = { people: Record<string, PersonEdit>; families: Record<string, FamilyEdit> };

/** Keeps edits apart from the tree they apply to, so that a corrected file can be loaded under them. */
export type EditStore = {
  /** Reports the saved edits now and after each change. Stays silent while they cannot be read. */
  subscribe: (onChange: (edits: Edits) => void) => () => void;
  savePerson: (id: string, edit: PersonEdit) => Promise<void>;
  saveFamily: (id: string, edit: FamilyEdit) => Promise<void>;
};

export function applyEdits(tree: FamilyTree, edits: Edits): FamilyTree {
  const people = new Map(tree.people);
  const families = new Map(tree.families);
  for (const [id, edit] of Object.entries(edits.people)) {
    const person = people.get(id);
    if (!person) continue; // The edit outlived the person, after a new file was loaded.
    const filled = Object.fromEntries(Object.entries(edit).map(([key, value]) => [key, value ?? undefined]));
    const edited: Person = { ...person, ...filled };
    if (!edited.living) edited.redacted = undefined;
    people.set(id, edited);
  }
  for (const [id, edit] of Object.entries(edits.families)) {
    const family = families.get(id);
    if (family) families.set(id, { ...family, ...edit });
  }
  return { people, families };
}

/** Every named place in the tree by its names, so that typing a known one finds its position. */
export function knownPlaces(tree: FamilyTree): Map<string, Place> {
  const places = new Map<string, Place>();
  for (const { birth, death, burial, residences } of tree.people.values()) {
    for (const event of [birth, death, burial, ...residences]) {
      const place = event?.place;
      for (const name of [place?.he, place?.en]) {
        if (place && name && !places.get(name)?.at) places.set(name, place);
      }
    }
  }
  return places;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export type DateFields = { day: string; month: string; year: string; about: boolean };

export const dateFields = (date?: PartialDate): DateFields => ({
  day: date?.day ? String(date.day) : '',
  month: date?.month ? String(date.month) : '',
  year: date?.year ? String(date.year) : '',
  about: date?.qualifier === 'about',
});

/** The date that the fields describe: undefined when they are empty, "invalid" when no such date exists. */
export function dateFrom({ day, month, year, about }: DateFields): PartialDate | undefined | 'invalid' {
  if (!day && !month && !year) return undefined;
  if (!/^\d{3,4}$/.test(year) || (day && !month) || !/^\d{0,2}$/.test(day)) return 'invalid';
  if (day) {
    const real = new Date(Date.UTC(2000, Number(month) - 1, Number(day)));
    real.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
    if (real.getUTCDate() !== Number(day) || real.getUTCMonth() !== Number(month) - 1) return 'invalid';
  }
  const words = [about && 'ABT', day && Number(day), month && MONTHS[Number(month) - 1], year];
  return parseDate(words.filter(Boolean).join(' ')) ?? 'invalid';
}
