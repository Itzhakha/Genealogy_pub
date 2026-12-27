import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { fullName } from './data/people';
import type { FamilyEdit, PersonEdit } from './data/edits';
import type { FamilySource } from './data/source';
import type { Lang, Person } from './data/types';

export type FamilyEditor = {
  savePerson: (id: string, change: PersonEdit) => Promise<void>;
  saveFamily: (id: string, change: FamilyEdit) => Promise<void>;
};

/** What the pages see: the family with its edits, and a way to make more when that is possible. */
export type FamilyValue = FamilySource & { editor?: FamilyEditor };

export const FamilyContext = createContext<FamilyValue | null>(null);

export function useFamily(): FamilyValue {
  const family = useContext(FamilyContext);
  if (!family) throw new Error('useFamily needs a FamilyContext above it.');
  return family;
}

export function useLang() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'en' ? 'en' : 'he';
  const nameOf = (person: Person) => fullName(person, lang) || t('person.unknownName');
  return { t, i18n, lang, nameOf };
}
