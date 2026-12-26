import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { fullName } from './data/people';
import type { FamilySource } from './data/source';
import type { Lang, Person } from './data/types';

export const FamilyContext = createContext<FamilySource | null>(null);

export function useFamily(): FamilySource {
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
