import { parseGedcom } from './gedcom';
import { redactLiving } from './privacy';
import sampleFamily from './sample-family.ged?raw';
import type { FamilyTree } from './types';

export type FamilySource = {
  tree: FamilyTree;
  /** The person the tree opens on. */
  startPerson: string;
};

/** The one place the site gets its data from. A signed-in database will replace the sample here. */
export function loadFamily(): FamilySource {
  return { tree: redactLiving(parseGedcom(sampleFamily)), startPerson: 'I14' };
}
