import { select } from 'd3-selection';
import 'd3-transition';
import { zoom, zoomIdentity, zoomTransform, type ZoomBehavior } from 'd3-zoom';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent } from 'react';
import { Avatar } from '../components/Avatar';
import { DivorceMark } from '../components/DivorceMark';
import { Lifespan } from '../components/Lifespan';
import { useFamily, useLang } from '../family';
import { treeLink } from '../route';
import { CARD, layoutTree, type View } from './layout';

/** Below this zoom names get hard to read, so a large tree opens on its focus instead of whole. */
const MIN_FIT = 0.7;
const PADDING = 48;

type Props = {
  focusId: string;
  view: View;
  selectedId?: string;
  onSelect: (id: string) => void;
};

export function TreeCanvas({ focusId, view, selectedId, onSelect }: Props) {
  const { tree } = useFamily();
  const { t, lang, nameOf } = useLang();
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const zoomer = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null);
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());

  // A new focus or view starts from its own default branches.
  const scene = `${focusId}-${view}`;
  const [shownScene, setShownScene] = useState(scene);
  if (scene !== shownScene) {
    setShownScene(scene);
    setToggled(new Set());
  }

  const layout = useMemo(
    () => layoutTree(tree, focusId, view, toggled),
    [tree, focusId, view, toggled],
  );
  // Named by person, so that someone in both the old and the new picture glides between them.
  const cards = useMemo(() => {
    const seen = new Map<string, number>();
    return layout.cards.map((card) => {
      const times = seen.get(card.personId) ?? 0;
      seen.set(card.personId, times + 1);
      return { ...card, key: `${card.personId}-${times}` };
    });
  }, [layout]);
  // Hebrew reads from the right, so the oldest child belongs there.
  const mirror = lang === 'he' ? -1 : 1;

  const fit = useCallback(
    (animate: boolean) => {
      const { clientWidth, clientHeight } = frame.current!;
      const focus = layout.cards.find((card) => card.personId === focusId)!;
      const xs = layout.cards.map((card) => card.x * mirror);
      const ys = layout.cards.map((card) => card.y);
      const left = Math.min(...xs) - CARD.width / 2 - PADDING;
      const right = Math.max(...xs) + CARD.width / 2 + PADDING;
      const top = Math.min(...ys) - CARD.height / 2 - PADDING;
      const bottom = Math.max(...ys) + CARD.height / 2 + PADDING + 40; // Room for the zoom buttons.
      const whole = Math.min(clientWidth / (right - left), clientHeight / (bottom - top), 1);
      const scale = Math.max(whole, MIN_FIT);
      // Along an axis where everything fits, centre it all; otherwise centre the focus.
      const x = (right - left) * scale <= clientWidth ? (left + right) / 2 : focus.x * mirror;
      const y = (bottom - top) * scale <= clientHeight ? (top + bottom) / 2 : focus.y;
      const target = zoomIdentity
        .translate(clientWidth / 2, clientHeight / 2)
        .scale(scale)
        .translate(-x, -y);
      const surface = select(frame.current!);
      if (animate) surface.transition().duration(motionTime()).call(zoomer.current!.transform, target);
      else surface.call(zoomer.current!.transform, target);
    },
    [layout, focusId, mirror],
  );

  useLayoutEffect(() => {
    const surface = select(frame.current!);
    zoomer.current = zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.2, 2])
      .on('zoom', ({ transform }) => {
        const dots = frame.current!.style;
        dots.backgroundPosition = `${transform.x}px ${transform.y}px`;
        dots.backgroundSize = `${28 * transform.k}px ${28 * transform.k}px`;
        stage.current!.style.transform = `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})`;
      });
    surface.call(zoomer.current).on('dblclick.zoom', null);
    return () => void surface.interrupt().on('.zoom', null);
  }, []);

  /** Moves the tree so that a card, or a button on one, is inside the frame. */
  const reveal = useCallback((element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    const view = frame.current!.getBoundingClientRect();
    const inside =
      box.left >= view.left && box.right <= view.right && box.top >= view.top && box.bottom <= view.bottom;
    if (inside) return;
    const { x, y } = element.dataset;
    select(frame.current!).call(zoomer.current!.translateTo, Number(x), Number(y));
  }, []);

  // Opening a branch must not move the picture, so only a new focus, view or direction fits it.
  const latestFit = useRef(fit);
  useLayoutEffect(() => {
    latestFit.current = fit;
  });
  useEffect(() => {
    const surface = frame.current!;
    let size = { width: surface.clientWidth, height: surface.clientHeight };
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = surface;
      const { k } = zoomTransform(surface);
      // Keep the same spot in the middle when the details panel opens or the window changes.
      select(surface).call(
        zoomer.current!.translateBy,
        (width - size.width) / 2 / k,
        (height - size.height) / 2 / k,
      );
      size = { width, height };
      const chosen = stage.current!.querySelector<HTMLElement>('.card[aria-pressed="true"]');
      if (chosen) reveal(chosen);
    });
    observer.observe(surface);
    return () => observer.disconnect();
  }, [reveal]);
  useLayoutEffect(() => latestFit.current(false), [mirror]);
  const drawnScene = useRef(scene);
  useEffect(() => {
    if (drawnScene.current === scene) return;
    drawnScene.current = scene;
    latestFit.current(true);
  }, [scene]);

  function flip(key: string) {
    setToggled((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function zoomBy(factor: number) {
    select(frame.current!).transition().duration(motionTime()).call(zoomer.current!.scaleBy, factor);
  }

  /** Brings a card reached with the keyboard into view. */
  function revealFocused(event: FocusEvent<HTMLElement>) {
    if (event.target.matches(':focus-visible')) reveal(event.target);
  }

  return (
    <div className="canvas">
      <div ref={frame} className="frame" dir="ltr">
        <div ref={stage} className="stage" onFocus={revealFocused}>
          <svg key={scene} aria-hidden="true" transform={`scale(${mirror} 1)`}>
            {layout.lines.map((line) => <path key={line.key} className={`${line.kind} ${branchClass(line.branch)}`} d={line.d} />)}
          </svg>
          {cards.map((card) => {
            const person = tree.people.get(card.personId)!;
            return (
              <button
                key={card.key}
                type="button"
                className={`card ${person.living ? '' : 'deceased'} ${person.id === focusId ? 'focus' : branchClass(card.branch)}`}
                dir={lang === 'he' ? 'rtl' : 'ltr'}
                aria-pressed={person.id === selectedId}
                data-x={card.x * mirror}
                data-y={card.y}
                style={{ left: card.x * mirror, top: card.y, width: CARD.width, height: CARD.height }}
                onClick={() => onSelect(person.id)}
              >
                <Avatar person={person} />
                <span className="card-text">
                  <b>{nameOf(person)}</b>
                  <small><Lifespan person={person} /></small>
                </span>
              </button>
            );
          })}
          {layout.divorces.map((mark) => (
            <span
              key={mark.key}
              className="divorce"
              role="img"
              aria-label={t('person.divorced')}
              title={t('person.divorced')}
              style={{ left: mark.x * mirror, top: mark.y }}
            >
              <DivorceMark />
            </span>
          ))}
          {layout.toggles.map((toggle) => {
            const owner = tree.people.get(toggle.key.split('/').at(-1)!.replace(/^(above|below):/, ''))!;
            const action = `${toggle.open ? 'hide' : 'show'}${toggle.side === 'above' ? 'Parents' : 'Children'}`;
            const label = t(`tree.${action}`, { name: nameOf(owner), count: toggle.count });
            return (
              <button
                key={toggle.key}
                type="button"
                className="toggle"
                aria-expanded={toggle.open}
                aria-label={label}
                title={label}
                data-x={toggle.x * mirror}
                data-y={toggle.y}
                style={{ left: toggle.x * mirror, top: toggle.y }}
                onClick={() => flip(toggle.key)}
              >
                {toggle.open ? '−' : `+${toggle.count}`}
              </button>
            );
          })}
          {layout.doorways.map((doorway) => {
            const label = t('tree.goToParents', { name: nameOf(tree.people.get(doorway.personId)!) });
            return (
              <a
                key={doorway.key}
                className="doorway"
                href={treeLink(doorway.personId)}
                aria-label={label}
                title={label}
                data-x={doorway.x * mirror}
                data-y={doorway.y}
                style={{ left: doorway.x * mirror, top: doorway.y }}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M4 7l4-4 4 4" /></svg>
              </a>
            );
          })}
        </div>
      </div>
      <div className="zoom">
        <button type="button" aria-label={t('tree.zoomIn')} title={t('tree.zoomIn')} onClick={() => zoomBy(1.35)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
        </button>
        <button type="button" aria-label={t('tree.zoomOut')} title={t('tree.zoomOut')} onClick={() => zoomBy(1 / 1.35)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
        </button>
        <button type="button" aria-label={t('tree.fit')} title={t('tree.fit')} onClick={() => fit(true)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3" /><path d="M10 2v4M10 14v4M2 10h4M14 10h4" /></svg>
        </button>
      </div>
    </div>
  );
}

const motionTime = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500);

const branchClass = (branch?: number) => (branch === undefined ? '' : `branch-${branch}`);
