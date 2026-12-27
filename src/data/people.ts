import type { Family, FamilyTree, Lang, PartialDate, Person, Text } from './types';

export const inLang = (text: Text | undefined, lang: Lang): string =>
  text?.[lang] ?? text?.he ?? text?.en ?? '';

export const fullName = (person: Person, lang: Lang): string =>
  [inLang(person.given, lang), inLang(person.surname, lang)].filter(Boolean).join(' ');

/** The name in the site's other language, when the file has one. */
export function otherName(person: Person, lang: Lang): string {
  const other = lang === 'he' ? 'en' : 'he';
  return [person.given[other], person.surname[other]].filter(Boolean).join(' ');
}

export function relatives(tree: FamilyTree, person: Person) {
  const get = (ids: string[]) => ids.map((id) => tree.people.get(id)!);
  const birthFamily = person.parentFamily ? tree.families.get(person.parentFamily) : undefined;
  return {
    parents: get(birthFamily?.partners ?? []),
    siblings: get(birthFamily?.children.filter((id) => id !== person.id) ?? []),
    unions: person.families.map((id) => {
      const family: Family = tree.families.get(id)!;
      return {
        family,
        partner: get(family.partners.filter((p) => p !== person.id))[0],
        children: get(family.children),
      };
    }),
  };
}

const QUALIFIERS: Record<Lang, Record<'about' | 'before' | 'after', string>> = {
  he: { about: 'בערך', before: 'לפני', after: 'אחרי' },
  en: { about: 'about', before: 'before', after: 'after' },
};

export function formatDate(date: PartialDate, lang: Lang): string {
  if (date.year === undefined) return date.raw;
  if (date.qualifier === 'between') return `${date.year}–${date.toYear}`;
  let text = String(date.year);
  if (date.month) {
    const day = new Date(Date.UTC(2000, date.month - 1, date.day ?? 1));
    day.setUTCFullYear(date.year);
    text = new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-GB', {
      day: date.day ? 'numeric' : undefined,
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(day);
  }
  return date.qualifier ? `${QUALIFIERS[lang][date.qualifier]} ${text}` : text;
}

const shortYear = (date?: PartialDate) =>
  date?.year === undefined ? '?' : `${date.qualifier ? '~' : ''}${date.year}`;

/** Such as "1922–2001". Empty when neither year is known. */
export function lifespan(person: Person): string {
  const birth = shortYear(person.birth?.date);
  const death = shortYear(person.death?.date);
  return birth === '?' && death === '?' ? '' : `${birth}–${death}`;
}

const normalise = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05c7'"׳״.]/g, '').replace(/[-־]/g, ' ');

/** Matches every typed word against the name in both languages. */
export function searchPeople(people: Iterable<Person>, query: string): Person[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return [...people].filter((person) => {
    const name = normalise(`${fullName(person, 'he')} ${fullName(person, 'en')}`).split(/\s+/);
    return words.every((word) => name.some((part) => part.startsWith(word)));
  });
}
