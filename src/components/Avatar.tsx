import { useLang } from '../family';
import { inLang } from '../data/people';
import type { Person } from '../data/types';

/** Stands in for a photo until photos are added. */
export function Avatar({ person }: { person: Person }) {
  const { lang } = useLang();
  return (
    <span className={`avatar sex-${person.sex}`} aria-hidden="true">
      {inLang(person.given, lang).charAt(0) || '?'}
    </span>
  );
}
