import type { Edits, EditStore } from './edits';

const STORAGE_KEY = 'family-tree-edits';

/** Keeps edits in this browser only. For the demo, where there is nowhere else to put them. */
export function browserEdits(): EditStore {
  const listeners = new Set<(edits: Edits) => void>();
  const read = (): Edits => {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Edits>;
    return { people: saved.people ?? {}, families: saved.families ?? {} };
  };
  const write = async (edits: Edits) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(edits));
    listeners.forEach((listener) => listener(edits));
  };
  return {
    subscribe(onChange) {
      try {
        onChange(read());
        listeners.add(onChange);
      } catch {
        // Storage is blocked or damaged, so the site stays read-only.
      }
      return () => listeners.delete(onChange);
    },
    savePerson: async (id, edit) => {
      const edits = read();
      await write({ ...edits, people: { ...edits.people, [id]: edit } });
    },
    saveFamily: async (id, edit) => {
      const edits = read();
      await write({ ...edits, families: { ...edits.families, [id]: edit } });
    },
  };
}
