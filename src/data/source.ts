import { browserEdits } from './browser-edits';
import type { EditStore } from './edits';
import { parseGedcom } from './gedcom';
import { redactLiving } from './privacy';
import sampleFamily from './sample-family.ged?raw';
import type { FamilyTree, Text } from './types';

export type FamilySource = {
  tree: FamilyTree;
  /** The family's name, shown as the name of the site. */
  title?: Text;
  /** The person the tree opens on. */
  startPerson: string;
  /** True for the invented family, so that the site can say so. */
  sample?: boolean;
  /** Where changes made on the site are kept. Without one the site is read-only. */
  store?: EditStore;
  /** Present when the visitor signed in. */
  signOut?: () => void;
};

/** The invented family, used when no database is set up. See `database.ts` for the real one. */
export function loadFamily(): FamilySource {
  return { tree: redactLiving(parseGedcom(sampleFamily)), startPerson: 'I14', sample: true, store: browserEdits() };
}
