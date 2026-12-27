import type { FamilyTree, Person } from './types';

/**
 * Removes everything but name, sex and family links from anyone who may be living.
 *
 * Whether a couple divorced counts as part of the link between them, so it stays; dates do not.
 * A person counts as living unless a death is recorded, even when no birth date is known.
 * This decides what the pages show. It is not access control: once real data is used, the
 * server must apply the same rule before the data leaves it.
 */
export function redactLiving(tree: FamilyTree): FamilyTree {
  const people = new Map(
    [...tree.people].map(([id, person]) => [id, person.living ? redact(person) : person]),
  );
  const families = new Map(
    [...tree.families].map(([id, family]) => {
      const hide = family.partners.some((partner) => tree.people.get(partner)!.living);
      return [id, hide ? { ...family, marriage: undefined } : family];
    }),
  );
  return { people, families };
}

function redact({ id, given, surname, sex, living, parentFamily, families }: Person): Person {
  return { id, given, surname, sex, living, parentFamily, families, residences: [], redacted: true };
}
