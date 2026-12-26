import { useLang } from '../family';
import { inLang } from '../data/people';
import type { Person } from '../data/types';

/** The person's face, or the first letter of the name when there is no portrait. */
export function Avatar({ person }: { person: Person }) {
  const { lang } = useLang();
  if (person.portrait) {
    return <img className={`avatar sex-${person.sex}`} src={person.portrait} alt="" draggable={false} />;
  }
  return (
    <span className={`avatar sex-${person.sex}`} aria-hidden="true">
      {inLang(person.given, lang).charAt(0) || '?'}
    </span>
  );
}
