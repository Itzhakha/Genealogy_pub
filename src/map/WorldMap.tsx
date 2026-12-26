import { geoMercator, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { useLang } from '../family';
import { countPeople, type MappedPlace, type MoveRoute, type PlaceVisits } from './journeys';
import { placeLabels } from './labels';

const PADDING = 70;
/** A single place, or places close together, should still show the sea and coast around them. */
const MAX_FIT_SCALE = 2600;
const TOUCH_RADIUS = 22;
const MIN_GAP = 18;
const MAX_ZOOM = 40;

type Props = {
  /** Every place the map must have room for, whatever the year. */
  extent: MappedPlace[];
  places: PlaceVisits[];
  routes: MoveRoute[];
  selectedPlace?: string;
  /** Routes that get full colour; the others step back. */
  highlighted: ReadonlySet<string>;
  onSelectPlace: (key: string) => void;
  nameOfPlace: (place: MappedPlace) => string;
};

export function WorldMap({ extent, places, routes, selectedPlace, highlighted, onSelectPlace, nameOfPlace }: Props) {
  const { t } = useLang();
  const surface = useRef<SVGSVGElement>(null);
  const zoomer = useRef<ZoomBehavior<SVGSVGElement, unknown>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity);
  const land = useLand();

  useLayoutEffect(() => {
    const svg = surface.current!;
    const measure = () => setSize({ width: svg.clientWidth, height: svg.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    zoomer.current = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, MAX_ZOOM])
      .on('zoom', (event) => setTransform(event.transform));
    select(svg).call(zoomer.current).on('dblclick.zoom', null);
    return () => {
      observer.disconnect();
      select(svg).interrupt().on('.zoom', null);
    };
  }, []);

  const { project, landPath } = useMemo(() => {
    const projection = geoMercator();
    const { width, height } = size;
    if (width && height && extent.length) {
      const pad = Math.min(PADDING, width / 5, height / 5);
      projection.fitExtent(
        [[pad, pad], [width - pad, height - pad]],
        { type: 'MultiPoint', coordinates: extent.map((place) => place.at) },
      );
      if (projection.scale() > MAX_FIT_SCALE) {
        const middle = projection.invert!([width / 2, height / 2])!;
        projection.scale(MAX_FIT_SCALE).center(middle).translate([width / 2, height / 2]);
      }
    }
    return {
      project: (place: MappedPlace) => projection(place.at)!,
      landPath: land ? (geoPath(projection)(land) ?? '') : '',
    };
  }, [size, extent, land]);

  const at = (place: MappedPlace) => transform.apply(project(place));
  const dots = places
    .map((visits) => {
      const [x, y] = at(visits.place);
      const radius = 6 + Math.sqrt(countPeople(visits.stops)) * 2.2;
      return { key: visits.key, x, y, name: nameOfPlace(visits.place), radius, hidden: 0, width: 0 };
    })
    .sort((a, b) => b.radius - a.radius)
    // Where dots would cover each other, the largest stands for all until the map is zoomed in.
    .reduce<{ key: string; x: number; y: number; name: string; radius: number; hidden: number; width: number }[]>(
      (shown, dot) => {
        const cover = shown.find((other) => Math.hypot(other.x - dot.x, other.y - dot.y) < MIN_GAP);
        if (cover) cover.hidden += 1;
        else shown.push(dot);
        return shown;
      },
      [],
    )
    .map((dot) => {
      const name = dot.hidden ? `${dot.name} +${dot.hidden}` : dot.name;
      return { ...dot, name, width: name.length * 9 + 8 };
    });
  const labels = placeLabels(dots, size.width);

  const zoomBy = (factor: number) =>
    select(surface.current!).transition().duration(250).call(zoomer.current!.scaleBy, factor);
  const fit = () =>
    select(surface.current!).transition().duration(400).call(zoomer.current!.transform, zoomIdentity);

  /** A dot that stands for several places zooms in on them; any other dot is selected. */
  function choose(dot: (typeof dots)[number]) {
    if (!dot.hidden || transform.k >= MAX_ZOOM) return onSelectPlace(dot.key);
    const [x, y] = transform.invert([dot.x, dot.y]);
    const scale = Math.min(transform.k * 3, MAX_ZOOM);
    const target = zoomIdentity.translate(size.width / 2, size.height / 2).scale(scale).translate(-x, -y);
    select(surface.current!).transition().duration(400).call(zoomer.current!.transform, target);
  }

  /** Picks the nearest dot: towns can be closer together than a fingertip is wide. */
  function onMapClick(event: MouseEvent) {
    const box = surface.current!.getBoundingClientRect();
    const distance = (dot: (typeof dots)[number]) =>
      Math.hypot(event.clientX - box.left - dot.x, event.clientY - box.top - dot.y);
    const nearest = dots
      .filter((dot) => distance(dot) <= Math.max(dot.radius, TOUCH_RADIUS))
      .sort((a, b) => distance(a) - distance(b))[0];
    if (nearest) choose(nearest);
  }

  function onPlaceKey(event: KeyboardEvent, dot: (typeof dots)[number]) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    choose(dot);
  }

  return (
    <div className="canvas map-canvas">
      <svg ref={surface} className="world" role="group" aria-label={t('map.label')} direction="ltr" onClick={onMapClick}>
        <path className="land" d={landPath} transform={transform.toString()} />
        {routes.map((route) => (
          <RouteArc
            key={route.key}
            from={at(route.from)}
            to={at(route.to)}
            people={countPeople(route.moves)}
            strong={highlighted.has(route.key)}
          />
        ))}
        {dots.map((dot) => (
          <g
            key={dot.key}
            className="place"
            role="button"
            tabIndex={0}
            aria-label={dot.name}
            aria-pressed={dot.key === selectedPlace}
            onKeyDown={(event) => onPlaceKey(event, dot)}
          >
            <circle className="dot" cx={dot.x} cy={dot.y} r={dot.radius} />
          </g>
        ))}
        {dots.map(({ key, name }) => {
          const label = labels.get(key);
          return label && <text key={key} x={label.x} y={label.y} dy="0.33em">{name}</text>;
        })}
      </svg>
      <div className="zoom">
        <button type="button" aria-label={t('map.zoomIn')} title={t('map.zoomIn')} onClick={() => zoomBy(1.6)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
        </button>
        <button type="button" aria-label={t('map.zoomOut')} title={t('map.zoomOut')} onClick={() => zoomBy(1 / 1.6)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
        </button>
        <button type="button" aria-label={t('map.fit')} title={t('map.fit')} onClick={fit}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3" /><path d="M10 2v4M10 14v4M2 10h4M14 10h4" /></svg>
        </button>
      </div>
    </div>
  );
}

type Point = [number, number];

/** Bends to one side of its direction, so that moves there and back stay apart. */
function RouteArc({ from, to, people, strong }: { from: Point; to: Point; people: number; strong: boolean }) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const control: Point = [(from[0] + to[0]) / 2 + dy * 0.22, (from[1] + to[1]) / 2 - dx * 0.22];
  // The middle of the curve, where it runs parallel to the straight line between its ends.
  const middle = [(from[0] + to[0]) / 4 + control[0] / 2, (from[1] + to[1]) / 4 + control[1] / 2];
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const width = 1.8 + people * 0.7;
  return (
    <g className={`route ${strong ? 'strong' : ''}`}>
      <path
        pathLength={1}
        strokeWidth={width}
        d={`M${from[0]} ${from[1]}Q${control[0]} ${control[1]} ${to[0]} ${to[1]}`}
      />
      {Math.hypot(dx, dy) > 34 && (
        <path
          className="arrow"
          d="M-5 -6 7 0 -5 6Z"
          transform={`translate(${middle[0]} ${middle[1]}) rotate(${angle}) scale(${0.8 + width * 0.12})`}
        />
      )}
    </g>
  );
}

/** Coastlines ship with the site, so no map service learns which places are viewed. */
function useLand() {
  const [land, setLand] = useState<ReturnType<typeof toLand>>();
  useEffect(() => {
    let current = true;
    void import('world-atlas/land-50m.json').then((module) => {
      if (current) setLand(toLand(module.default as unknown as LandTopology));
    });
    return () => {
      current = false;
    };
  }, []);
  return land;
}

type LandTopology = Topology<{ land: GeometryCollection }>;
const toLand = (topology: LandTopology) => feature(topology, topology.objects.land);

