import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseGedcom } from '../src/data/gedcom';
import { CARD, layoutTree, type Layout, type View } from '../src/tree/layout';

const tree = parseGedcom(
  readFileSync(process.env.GEDCOM ?? new URL('../src/data/sample-family.ged', import.meta.url), 'utf8'),
);
const VIEWS: View[] = ['family', 'ancestors', 'descendants'];
const ids = (layout: Layout) => new Set(layout.cards.map((card) => card.personId));

/** Opens every closed branch, a few generations at a time. */
function openAll(focus: string, view: View): Layout {
  const toggled = new Set<string>();
  for (;;) {
    const layout = layoutTree(tree, focus, view, toggled);
    const closed = layout.toggles.filter((toggle) => !toggle.open);
    if (!closed.length) return layout;
    for (const { key } of closed) if (!toggled.delete(key)) toggled.add(key);
  }
}

function expectSound(layout: Layout) {
  const { cards, lines, toggles, doorways } = layout;
  for (const [i, a] of cards.entries()) {
    for (const b of cards.slice(i + 1)) {
      const overlap = Math.abs(a.x - b.x) < CARD.width && Math.abs(a.y - b.y) < CARD.height;
      if (overlap) throw new Error(`${a.key} overlaps ${b.key}`);
    }
  }
  for (const list of [cards, lines, toggles, doorways]) {
    expect(new Set(list.map((item) => item.key)).size).toBe(list.length);
  }
  for (const { x, y } of [...cards, ...toggles, ...doorways]) expect(Number.isFinite(x + y)).toBe(true);
}

describe('layoutTree', () => {
  it.each(VIEWS)('shows the focus and never overlaps cards, for everyone: %s', (view) => {
    for (const id of tree.people.keys()) {
      const layout = layoutTree(tree, id, view, new Set());
      expect(ids(layout)).toContain(id);
      expectSound(layout);
      expectSound(openAll(id, view));
    }
  });
});

describe.skipIf(process.env.GEDCOM)('layoutTree on the sample family', () => {
  it('shows parents, siblings, children and grandparents around a person', () => {
    const shown = ids(layoutTree(tree, 'I14', 'family', new Set()));
    for (const id of ['I5', 'I8', 'I15', 'I16', 'I17', 'I24', 'I33', 'I1', 'I4']) expect(shown).toContain(id);
  });

  it('shows both marriages, with each child under the right one', () => {
    const layout = layoutTree(tree, 'I7', 'descendants', new Set());
    const [moshe, luna, miriam, leah, shmuel] = ['I7', 'I10', 'I11', 'I19', 'I20'].map(
      (id) => layout.cards.find((card) => card.personId === id)!,
    );
    expect(luna!.x).toBeGreaterThan(moshe!.x);
    expect(miriam!.x).toBeGreaterThan(luna!.x);
    expect(shmuel!.x).toBeGreaterThan(leah!.x);
  });

  it('closes an open branch', () => {
    const before = layoutTree(tree, 'I14', 'family', new Set());
    const toggle = before.toggles.find((t) => t.side === 'below' && t.open && t.key.endsWith('/I14'))!;
    const after = ids(layoutTree(tree, 'I14', 'family', new Set([toggle.key])));
    expect(after).not.toContain('I24');
    expect(after).toContain('I15');
  });

  it('survives a file in which someone is their own ancestor', () => {
    const loop = parseGedcom(
      '0 @A@ INDI\n1 NAME A\n0 @B@ INDI\n1 NAME B\n0 @F@ FAM\n1 HUSB @A@\n1 CHIL @B@\n0 @G@ FAM\n1 HUSB @B@\n1 CHIL @A@',
    );
    expect(layoutTree(loop, 'A', 'family', new Set()).cards.length).toBeGreaterThan(0);
  });
});
