import { useEffect, useMemo, useState } from 'react';
import { inLang } from '../data/people';
import { useFamily, useLang } from '../family';
import {
  countPeople,
  journeyOf,
  mainArea,
  movesOf,
  placeKey,
  placesUntil,
  routesUntil,
  type MappedPlace,
} from '../map/journeys';
import { WorldMap } from '../map/WorldMap';
import { personLink } from '../route';

const MS_PER_YEAR = 110;

export function MapPage({ personId }: { personId?: string }) {
  const { tree } = useFamily();
  const { t, lang, nameOf } = useLang();
  const person = personId ? tree.people.get(personId) : undefined;

  const { stops, moves, extent, first, last } = useMemo(() => {
    const travellers = person ? [person] : [...tree.people.values()];
    const journeys = travellers.map((traveller) => journeyOf(tree, traveller));
    const allStops = journeys.flat();
    const years = allStops.flatMap((stop) => stop.year ?? []);
    return {
      stops: allStops,
      moves: journeys.flatMap(movesOf),
      extent: person ? allStops.map((stop) => stop.place) : mainArea(allStops),
      first: Math.min(...years),
      last: Math.max(...years),
    };
  }, [tree, person]);

  // No chosen year means the whole story, including events without a year.
  const [chosenYear, setChosenYear] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<{ kind: 'place' | 'route'; key: string }>();
  const year = Math.min(Math.max(chosenYear ?? last, first), last);
  const limit = year >= last ? Infinity : year;

  // Another journey starts from its own full picture.
  const [shownPerson, setShownPerson] = useState(personId);
  if (shownPerson !== personId) {
    setShownPerson(personId);
    setChosenYear(undefined);
    setPlaying(false);
    setSelected(undefined);
  }

  useEffect(() => {
    if (!playing) return;
    if (year >= last) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setChosenYear(year + 1), MS_PER_YEAR);
    return () => clearTimeout(timer);
  }, [playing, year, last]);

  const routes = useMemo(() => routesUntil(moves, limit), [moves, limit]);
  const places = useMemo(() => placesUntil(stops, limit), [stops, limit]);

  const place = selected?.kind === 'place' ? places.find(({ key }) => key === selected.key) : undefined;
  const route = selected?.kind === 'route' ? routes.find(({ key }) => key === selected.key) : undefined;
  const highlighted = new Set(
    routes
      .filter(({ key, from, to }) =>
        route ? key === route.key : !place || [from, to].some((end) => placeKey(end) === place.key),
      )
      .map(({ key }) => key),
  );

  /** The town alone; the panel has room for the full name. */
  const town = (where: MappedPlace) => inLang(where, lang).split(',')[0]!;
  const routeName = (between: { from: MappedPlace; to: MappedPlace }) =>
    t('map.route', { from: town(between.from), to: town(between.to) });
  const yearText = (value?: number) => (value === undefined ? t('map.undated') : String(value));

  function play() {
    if (!playing && year >= last) setChosenYear(first);
    setPlaying(!playing);
  }

  const title = person ? t('map.titleOne', { name: nameOf(person) }) : t('map.title');
  if (!stops.length) {
    return (
      <div className="page">
        <h1>{title}</h1>
        <p>{t('map.noPlaces')}</p>
        {person && <a className="button" href="#map">{t('map.everyone')}</a>}
      </div>
    );
  }

  return (
    <div className="tree-page map-page">
      <div className="map-main">
        <WorldMap
          extent={extent}
          places={places}
          routes={routes}
          selectedPlace={place?.key}
          highlighted={highlighted}
          onSelectPlace={(key) => setSelected(place?.key === key ? undefined : { kind: 'place', key })}
          nameOfPlace={town}
        />
        {first < last && (
          <div className="years">
            <button type="button" aria-label={t(playing ? 'map.pause' : 'map.play')} onClick={play}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d={playing ? 'M6 4v12M14 4v12' : 'M6 3.5v13l10-6.5z'} />
              </svg>
            </button>
            <label htmlFor="map-year">{t('map.year')} <b>{year}</b></label>
            <input
              id="map-year"
              type="range"
              min={first}
              max={last}
              value={year}
              onChange={(event) => {
                setPlaying(false);
                setChosenYear(Number(event.target.value));
              }}
            />
          </div>
        )}
      </div>
      <aside>
        {place || route ? (
          <>
            <button type="button" className="link" onClick={() => setSelected(undefined)}>{t('map.back')}</button>
            <h1>{place ? inLang(place.place, lang) : routeName(route!)}</h1>
            <ul className="visits">
              {place?.stops.map((stop, index) => (
                <li key={index}>
                  <a href={personLink(stop.person.id)}>{nameOf(stop.person)}</a>
                  <small>{t(`map.${stop.kind}`)}, {yearText(stop.year)}</small>
                </li>
              ))}
              {route?.moves.map((move, index) => (
                <li key={index}>
                  <a href={personLink(move.person.id)}>{nameOf(move.person)}</a>
                  <small>{yearText(move.year)}</small>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <h1>{title}</h1>
            {person && <a className="link" href="#map">{t('map.everyone')}</a>}
            <h2>{t('map.routes')}</h2>
            {routes.length ? (
              <ul className="routes">
                {routes.map((option) => (
                  <li key={option.key}>
                    <button type="button" onClick={() => setSelected({ kind: 'route', key: option.key })}>
                      <b>{routeName(option)}</b>
                      <small>
                        {yearText(option.firstYear)}
                        {!person && ` · ${option.moves.map((move) => nameOf(move.person)).join(', ')}`}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t('map.noRoutes')}</p>
            )}
          </>
        )}
        <p className="note">{t('map.about')}</p>
        {!person && (
          <p className="note">{t('map.coverage', { shown: countPeople(stops), total: tree.people.size })}</p>
        )}
      </aside>
    </div>
  );
}
