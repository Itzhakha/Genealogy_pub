import { relatives } from '../data/people';
import type { Person } from '../data/types';
import { useFamily, useLang } from '../family';
import { Lifespan } from './Lifespan';

/** A person's parents, siblings, partners and children, as links made by `linkTo`. */
export function FamilyLinks({ person, linkTo }: { person: Person; linkTo: (id: string) => string }) {
  const { tree } = useFamily();
  const { t, nameOf } = useLang();
  const { parents, siblings, unions } = relatives(tree, person);

  const group = (key: string, title: string, people: Person[]) =>
    people.length > 0 && (
      <div key={key}>
        <h3>{title}</h3>
        <ul>
          {people.map((relative) => (
            <li key={relative.id}>
              <a href={linkTo(relative.id)}>{nameOf(relative)}</a>{' '}
              <small><Lifespan person={relative} /></small>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="relatives">
      {group('parents', t('person.parents'), parents)}
      {group('siblings', t('person.siblings'), siblings)}
      {unions.map(({ family, partner, children }) => [
        partner && group(`${family.id}-partner`, t(family.divorced ? 'person.formerPartner' : 'person.partner'), [partner]),
        group(
          `${family.id}-children`,
          partner && unions.length > 1
            ? t('person.childrenWith', { name: nameOf(partner) })
            : t('person.children'),
          children,
        ),
      ])}
    </div>
  );
}
