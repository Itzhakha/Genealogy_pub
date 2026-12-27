import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyEdits, type Edits } from './data/edits';
import type { FamilySource } from './data/source';
import { FamilyContext, type FamilyEditor } from './family';

/** Lays the saved edits over the family, and lets the pages below add more. */
export function EditableFamily({ source, children }: { source: FamilySource; children: ReactNode }) {
  const { store } = source;
  const [edits, setEdits] = useState<Edits>();

  useEffect(() => store?.subscribe(setEdits), [store]);

  const family = useMemo(() => {
    // No editing before the saved edits are known, or a new one could wipe out an older one.
    if (!store || !edits) return source;
    const editor: FamilyEditor = {
      savePerson: (id, change) => store.savePerson(id, { ...edits.people[id], ...change }),
      saveFamily: (id, change) => store.saveFamily(id, { ...edits.families[id], ...change }),
    };
    return { ...source, tree: applyEdits(source.tree, edits), editor };
  }, [source, store, edits]);

  return <FamilyContext value={family}>{children}</FamilyContext>;
}
