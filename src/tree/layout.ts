import { hierarchy, tree as d3tree, type HierarchyPointNode } from 'd3-hierarchy';
import type { Family, FamilyTree } from '../data/types';

export const CARD = { width: 172, height: 72 };
const PARTNER_GAP = 30;
const UNIT_GAP = 26;
const BRANCH_GAP = 48;
const LEVEL = CARD.height + 88;

/** How many generations are open around the focus before anyone expands more. */
const OPEN_ABOVE = 2;
const OPEN_BELOW = 2;

export type View = 'family' | 'ancestors' | 'descendants';

export type Card = { key: string; personId: string; x: number; y: number };
export type Line = { key: string; kind: 'partner' | 'child'; d: string };
export type Toggle = {
  key: string;
  x: number;
  y: number;
  side: 'above' | 'below';
  open: boolean;
  /** People that opening reveals. */
  count: number;
};
/** Marks a partner whose own parents are in the tree but belong to another view. */
export type Doorway = { key: string; personId: string; x: number; y: number };

export type Layout = { cards: Card[]; lines: Line[]; toggles: Toggle[]; doorways: Doorway[] };

/** One person with their partners, drawn side by side, or a pair of parents. */
type Unit = {
  key: string;
  members: string[];
  /** Families joining the members: families[i] links the first member to its partner. */
  families: { family: Family; partnerIndex?: number }[];
  /** For units above: the card in the unit below that these are the parents of. */
  childIndex?: number;
  /** For units below: which of the parent unit's families this unit descends from. */
  familyIndex?: number;
  toggles: { key: string; open: boolean; count: number; memberIndex: number }[];
  children: Unit[];
};

const unitWidth = (unit: Unit) =>
  unit.members.length * CARD.width + (unit.members.length - 1) * PARTNER_GAP;

/**
 * Lays the tree out around one person. Coordinates are card centres, for left-to-right
 * reading; the caller mirrors x for right-to-left.
 *
 * `toggled` holds the keys of branches whose default open or closed state was flipped.
 */
export function layoutTree(
  tree: FamilyTree,
  focusId: string,
  view: View,
  toggled: ReadonlySet<string>,
): Layout {
  const person = (id: string) => tree.people.get(id)!;
  const parentsOf = (id: string): Family | undefined => {
    const family = tree.families.get(person(id).parentFamily ?? '');
    return family?.partners.length ? family : undefined;
  };
  const isOpen = (key: string, byDefault: boolean) => byDefault !== toggled.has(key);

  /** `depth` counts generations below the focus; -1 means outside the focus's own line. */
  function below(id: string, depth: number, path: string[], firstFamily?: string): Unit {
    const key = [...path, id].join('/');
    const familyIds = [...person(id).families].sort(
      (a, b) => Number(b === firstFamily) - Number(a === firstFamily),
    );
    const members = [id];
    const families: Unit['families'] = familyIds.map((familyId) => {
      const family = tree.families.get(familyId)!;
      const partner = family.partners.find((p) => p !== id);
      if (!partner) return { family };
      return { family, partnerIndex: members.push(partner) - 1 };
    });
    const count = families.reduce((sum, { family }) => sum + family.children.length, 0);
    // A person who is their own ancestor in a faulty file must not loop forever.
    const canOpen = count > 0 && !path.includes(id);
    const byDefault = path.length === 0 || (depth >= 0 && depth < OPEN_BELOW);
    const open = canOpen && isOpen(`below:${key}`, byDefault);
    return {
      key: `below:${key}`,
      members,
      families,
      toggles: canOpen ? [{ key: `below:${key}`, open, count, memberIndex: 0 }] : [],
      children: open
        ? families.flatMap(({ family }, familyIndex) =>
            family.children.map((childId) => ({
              ...below(childId, childId === focusId ? 0 : depth < 0 ? -1 : depth + 1, [...path, id]),
              familyIndex,
            })),
          )
        : [],
    };
  }

  function parentUnits(members: string[], depth: number, path: string[]) {
    const toggles: Unit['toggles'] = [];
    const children: Unit[] = [];
    members.forEach((id, memberIndex) => {
      const family = parentsOf(id);
      if (!family || path.includes(id)) return;
      const key = `above:${[...path, id].join('/')}`;
      const open = isOpen(key, depth < OPEN_ABOVE);
      toggles.push({ key, open, count: family.partners.length, memberIndex });
      if (!open) return;
      children.push({
        key,
        members: family.partners,
        families: [{ family, partnerIndex: family.partners.length > 1 ? 1 : undefined }],
        childIndex: memberIndex,
        ...parentUnits(family.partners, depth + 1, [...path, id]),
      });
    });
    return { toggles, children };
  }

  const birthFamily = view === 'family' ? parentsOf(focusId) : undefined;
  let down: Unit;
  let up: Unit; // Shares its root with `down`.
  if (birthFamily) {
    // Start from the parents, so that brothers and sisters are in the picture.
    const [head, partner] = birthFamily.partners;
    down = below(head!, -1, [], birthFamily.id);
    const parents = partner ? [head!, partner] : [head!];
    up = { ...down, ...parentUnits(parents, 1, []) };
  } else {
    down =
      view === 'ancestors'
        ? { key: 'focus', members: [focusId], families: [], toggles: [], children: [] }
        : below(focusId, 0, []);
    up =
      view === 'descendants'
        ? { ...down, toggles: [], children: [] }
        : { ...down, ...parentUnits([focusId], 0, []) };
  }

  const layout: Layout = { cards: [], lines: [], toggles: [], doorways: [] };
  const downNodes = place(down).descendants();
  const upNodes = place(up).descendants();

  for (const node of downNodes) {
    drawUnit(node.data, node.x, node.y);
    if (node.parent) {
      const parent = node.parent;
      const link = parent.data.families[node.data.familyIndex!]!;
      const from = familyPoint(parent.data, parent.x, parent.y, link.partnerIndex);
      drawElbow(`down:${node.data.key}`, from, {
        x: memberX(node.data, node.x, 0),
        y: node.y - CARD.height / 2,
      }, node.data.familyIndex!);
    }
    for (const toggle of node.data.toggles) {
      const first = node.data.families.find(({ family }) => family.children.length)!;
      layout.toggles.push({
        ...toggle,
        side: 'below',
        x: familyPoint(node.data, node.x, node.y, first.partnerIndex).x,
        y: node.y + CARD.height / 2 + 16,
      });
    }
    const isRoot = !node.parent;
    node.data.members.forEach((id, index) => {
      if (index === 0 || !parentsOf(id)) return;
      if (isRoot && up.toggles.some((toggle) => toggle.memberIndex === index)) return;
      layout.doorways.push({
        key: `${node.data.key}:${index}`,
        personId: id,
        x: memberX(node.data, node.x, index),
        y: node.y - CARD.height / 2 - 14,
      });
    });
  }

  for (const node of upNodes) {
    const y = -node.y;
    if (node.parent) {
      drawUnit(node.data, node.x, y);
      const from = familyPoint(node.data, node.x, y, node.data.families[0]!.partnerIndex);
      drawElbow(`up:${node.data.key}`, from, {
        x: memberX(node.parent.data, node.parent.x, node.data.childIndex!),
        y: -node.parent.y - CARD.height / 2,
      }, node.data.childIndex!);
    }
    for (const toggle of node.data.toggles) {
      layout.toggles.push({
        ...toggle,
        side: 'above',
        x: memberX(node.data, node.x, toggle.memberIndex),
        y: y - CARD.height / 2 - 14,
      });
    }
  }
  return layout;

  function drawUnit(unit: Unit, x: number, y: number) {
    unit.members.forEach((personId, index) => {
      layout.cards.push({ key: `${unit.key}:${index}`, personId, x: memberX(unit, x, index), y });
    });
    if (unit.members.length > 1) {
      const last = unit.members.length - 1;
      layout.lines.push({
        key: `partners:${unit.key}`,
        kind: 'partner',
        d: `M${memberX(unit, x, 0)} ${y}H${memberX(unit, x, last)}`,
      });
    }
  }

  function drawElbow(
    key: string,
    from: { x: number; y: number },
    to: { x: number; y: number },
    lane: number,
  ) {
    // Each family gets its own lane, so half-siblings' lines stay apart.
    const turn = to.y - 34 - lane * 9;
    layout.lines.push({ key, kind: 'child', d: `M${from.x} ${from.y}V${turn}H${to.x}V${to.y}` });
  }
}

function place(root: Unit): HierarchyPointNode<Unit> {
  return d3tree<Unit>()
    .nodeSize([1, LEVEL])
    .separation(
      (a, b) =>
        (unitWidth(a.data) + unitWidth(b.data)) / 2 + (a.parent === b.parent ? UNIT_GAP : BRANCH_GAP),
    )(hierarchy(root, (unit) => unit.children));
}

function memberX(unit: Unit, centre: number, index: number): number {
  return centre - unitWidth(unit) / 2 + CARD.width / 2 + index * (CARD.width + PARTNER_GAP);
}

/** Where a family's line to its children starts: between the partners, or under a lone parent. */
function familyPoint(unit: Unit, x: number, y: number, partnerIndex?: number) {
  return partnerIndex === undefined
    ? { x: memberX(unit, x, 0), y: y + CARD.height / 2 }
    : { x: memberX(unit, x, partnerIndex) - (CARD.width + PARTNER_GAP) / 2, y };
}
