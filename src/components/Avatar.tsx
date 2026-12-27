import { createContext, useContext } from 'react';
import { useLang } from '../family';
import { inLang } from '../data/people';
import type { Person } from '../data/types';

/** Lets a page show letters in place of faces. */
export const ShowPortraits = createContext(true);

/** The person's face, or the first letter of the name when there is no portrait. */
export function Avatar({ person }: { person: Person }) {
  const { lang } = useLang();
  const showPortraits = useContext(ShowPortraits);
  if (person.portrait && showPortraits) {
    return <img className={`avatar sex-${person.sex}`} src={person.portrait} alt="" draggable={false} />;
  }
  return (
    <span className={`avatar sex-${person.sex}`} aria-hidden="true">
      {inLang(person.given, lang).charAt(0) || '?'}
    </span>
  );
}
