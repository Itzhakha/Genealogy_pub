import { lifespan } from '../data/people';
import type { Person } from '../data/types';
import { useLang } from '../family';

/** Years of birth and death, marked so that it is clear at a glance who has died. */
export function Lifespan({ person }: { person: Person }) {
  const { t } = useLang();
  const years = lifespan(person);
  return (
    <>
      {!person.living && <span className="memorial">{t(years ? 'person.memorial' : 'person.deceased')} </span>}
      {years && <bdi dir="ltr">{years}</bdi>}
    </>
  );
}
