import { useMemo, useState, type CSSProperties } from 'react';
import { Avatar } from '../components/Avatar';
import { lifespan } from '../data/people';
import { useFamily, useLang } from '../family';
import { personLink } from '../route';
import { aliveIn, countAlive, fullestYear, lifetimesOf } from '../timeline/lifetimes';

export function TimelinePage() {
  const { tree } = useFamily();
  const { t, nameOf } = useLang();
  const lifetimes = useMemo(() => lifetimesOf(tree), [tree]);
  const [year, setYear] = useState(() => fullestYear(lifetimes));

  if (!lifetimes.length) {
    return (
      <div className="page">
        <h1>{t('timeline.title')}</h1>
        <p>{t('timeline.empty')}</p>
      </div>
    );
  }

  const first = Math.floor(Math.min(...lifetimes.map(({ from }) => from)) / 10) * 10;
  const last = Math.ceil(Math.max(...lifetimes.map(({ to }) => to)) / 10) * 10;
  const share = (value: number) => `${((value - first) / (last - first)) * 100}%`;
  const decades = Array.from({ length: (last - first) / 10 + 1 }, (_, index) => first + index * 10);

  return (
    <div className="timeline-page">
      <div className="page timeline" style={{ '--now': share(year) } as CSSProperties}>
        <h1>{t('timeline.title')}</h1>
        <p>{t('timeline.about')}</p>
        <div className="decades" aria-hidden="true">
          <div>
            {decades.map((decade) => (
              <span key={decade} className={decade % 20 ? 'odd' : ''} style={{ insetInlineStart: share(decade) }}>
                {decade}
              </span>
            ))}
          </div>
        </div>
        <ol>
          {lifetimes.map((lifetime) => {
            const { person, birth, death, from, to } = lifetime;
            const alive = aliveIn(lifetime, year);
            const fade = birth === undefined ? 'no-birth' : death === undefined ? 'no-death' : '';
            return (
              <li key={person.id} className={`alive-${alive}`}>
                <a href={personLink(person.id)}>
                  <Avatar person={person} />
                  <span>
                    <b>{nameOf(person)}</b>
                    <small>
                      <bdi dir="ltr">{lifespan(person)}</bdi>
                      {alive === 'yes' && birth !== undefined && ` · ${t('timeline.age', { age: year - birth })}`}
                    </small>
                  </span>
                </a>
                <div className="track">
                  <i
                    className={fade}
                    style={{ insetInlineStart: share(from), inlineSize: `calc(${share(to)} - ${share(from)})` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
        <p className="note">
          {t('timeline.coverage', { shown: lifetimes.length, total: tree.people.size })}
        </p>
      </div>
      <div className="years">
        <label htmlFor="timeline-year">{t('timeline.year')} <b>{year}</b></label>
        <input
          id="timeline-year"
          type="range"
          min={first}
          max={last}
          value={year}
          onChange={(event) => setYear(Number(event.target.value))}
        />
        <output htmlFor="timeline-year">{t('timeline.alive', { count: countAlive(lifetimes, year) })}</output>
      </div>
    </div>
  );
}
