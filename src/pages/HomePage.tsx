import { useMemo } from 'react';
import { Avatar } from '../components/Avatar';
import { Lifespan } from '../components/Lifespan';
import { branchesOf, countGenerations } from '../data/overview';
import { inLang } from '../data/people';
import { useFamily, useLang } from '../family';
import { personLink, treeLink } from '../route';
import { lifetimesOf } from '../timeline/lifetimes';

export function HomePage() {
  const { tree, startPerson, title } = useFamily();
  const { t, lang, nameOf } = useLang();
  const { branches, generations, faces, firstYear } = useMemo(() => {
    const years = lifetimesOf(tree).flatMap(({ birth, death }) => birth ?? death ?? []);
    return {
      branches: branchesOf(tree, startPerson),
      generations: countGenerations(tree),
      faces: [...tree.people.values()].filter((person) => person.portrait),
      firstYear: years.length ? Math.min(...years) : undefined,
    };
  }, [tree, startPerson]);

  return (
    <div className="home">
      <section className="welcome">
        <div className="page">
          <h1>{inLang(title, lang) || t('siteName')}</h1>
          <p>
            {t('home.summary', { people: tree.people.size, generations })}
            {firstYear !== undefined && ` ${t('home.since', { year: firstYear })}`}
          </p>
          <div className="actions">
            <a className="button" href={treeLink(startPerson)}>{t('home.openTree')}</a>
            <a className="button quiet" href="#timeline">{t('home.openTimeline')}</a>
            <a className="button quiet" href="#map">{t('home.openMap')}</a>
          </div>
        </div>
      </section>
      <div className="page">
        {branches.length > 0 && (
          <section>
            <h2>{t('home.branches')}</h2>
            <ul className="branches">
              {branches.map(({ couple, descendants }, index) => (
                <li key={couple[0]!.id} className={`branch-${index % 6}`}>
                  <a href={treeLink(couple[0]!.id)}>
                    <span className="couple">
                      {couple.map((person) => <Avatar key={person.id} person={person} />)}
                    </span>
                    {couple.map((person) => (
                      <span key={person.id}>
                        <b>{nameOf(person)}</b> <small><Lifespan person={person} /></small>
                      </span>
                    ))}
                    <small>{t('home.descendants', { count: descendants })}</small>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {faces.length > 0 && (
          <section>
            <h2>{t('home.faces')}</h2>
            <ul className="faces">
              {faces.map((person) => (
                <li key={person.id}>
                  <a href={personLink(person.id)}>
                    <Avatar person={person} />
                    <b>{nameOf(person)}</b>
                    <small><Lifespan person={person} /></small>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
