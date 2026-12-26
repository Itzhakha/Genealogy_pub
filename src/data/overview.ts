import type { FamilyTree, Person } from './types';

/** Everyone descended from a person, without the person. */
export function descendantsOf(tree: FamilyTree, person: Person): Set<string> {
  const found = new Set<string>();
  const queue = [person];
  while (queue.length) {
    for (const familyId of queue.pop()!.families) {
      for (const child of tree.families.get(familyId)!.children) {
        if (found.has(child)) continue;
        found.add(child);
        queue.push(tree.people.get(child)!);
      }
    }
  }
  return found;
}

export type Branch = { couple: Person[]; descendants: number };

/** The grandparents of a person and of their partners: the natural ways into the tree. */
export function branchesOf(tree: FamilyTree, personId: string): Branch[] {
  const person = tree.people.get(personId)!;
  const parentsOf = (id: string) => {
    const family = tree.people.get(id)!.parentFamily;
    return family ? tree.families.get(family)!.partners : [];
  };
  const partners = person.families.flatMap((id) =>
    tree.families.get(id)!.partners.filter((partner) => partner !== personId),
  );
  const couples = [personId, ...partners].flatMap(parentsOf).map(parentsOf);
  const unique = new Map(couples.filter((couple) => couple.length).map((couple) => [couple.join(), couple]));
  return [...unique.values()].map((ids) => {
    const couple = ids.map((id) => tree.people.get(id)!);
    return { couple, descendants: new Set(couple.flatMap((one) => [...descendantsOf(tree, one)])).size };
  });
}

/** The longest line of parents and children in the tree. */
export function countGenerations(tree: FamilyTree): number {
  const depths = new Map<string, number>();
  const depthOf = (id: string): number => {
    const known = depths.get(id);
    if (known !== undefined) return known;
    depths.set(id, 1); // Guards against a file in which someone is their own ancestor.
    const { parentFamily } = tree.people.get(id)!;
    const parents = parentFamily ? tree.families.get(parentFamily)!.partners : [];
    const depth = 1 + Math.max(0, ...parents.map(depthOf));
    depths.set(id, depth);
    return depth;
  };
  return Math.max(0, ...[...tree.people.keys()].map(depthOf));
}
