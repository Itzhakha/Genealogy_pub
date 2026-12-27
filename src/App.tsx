import { useEffect } from 'react';
import { PersonSearch } from './components/PersonSearch';
import { inLang } from './data/people';
import { useFamily, useLang } from './family';
import { EditPage } from './pages/EditPage';
import { HomePage } from './pages/HomePage';
import { MapPage } from './pages/MapPage';
import { PeoplePage } from './pages/PeoplePage';
import { PersonPage } from './pages/PersonPage';
import { TimelinePage } from './pages/TimelinePage';
import { TreePage } from './pages/TreePage';
import { useRoute } from './route';

export function App() {
  const { t, i18n, lang } = useLang();
  const { title, sample, signOut } = useFamily();
  const route = useRoute();
  const personId = route.page === 'person' || route.page === 'edit' ? route.id : undefined;

  const siteName = inLang(title, lang) || t('siteName');

  useEffect(() => {
    document.title = siteName;
  }, [siteName]);

  useEffect(() => {
    window.scrollTo(0, 0); // Returns a promise in newer browsers, so it must not be the effect's result.
  }, [route.page, personId]);

  return (
    <div className={`app app-${route.page}`}>
      <header>
        <a className="brand" href="#home">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 30V15M16 22 8 16M16 19l8-6" />
            <circle cx="16" cy="8" r="6" />
            <circle cx="6.500" cy="14" r="4.500" />
            <circle cx="25.500" cy="11" r="4.500" />
          </svg>
          {siteName}
        </a>
        <nav aria-label={t('nav.label')}>
          <a href="#tree" aria-current={route.page === 'tree' ? 'page' : undefined}>
            {t('nav.tree')}
          </a>
          <a href="#map" aria-current={route.page === 'map' ? 'page' : undefined}>
            {t('nav.map')}
          </a>
          <a href="#timeline" aria-current={route.page === 'timeline' ? 'page' : undefined}>
            {t('nav.timeline')}
          </a>
          <a href="#people" aria-current={route.page === 'people' ? 'page' : undefined}>
            {t('nav.people')}
          </a>
        </nav>
        <PersonSearch />
        <button
          type="button"
          className="language"
          lang={lang === 'he' ? 'en' : 'he'}
          onClick={() => void i18n.changeLanguage(lang === 'he' ? 'en' : 'he')}
        >
          {t('otherLanguage')}
        </button>
        {signOut && (
          <button type="button" className="language" onClick={signOut}>{t('signIn.signOut')}</button>
        )}
      </header>
      <main>
        {route.page === 'home' && <HomePage />}
        {route.page === 'timeline' && <TimelinePage />}
        {route.page === 'tree' && <TreePage requestedId={route.id} />}
        {route.page === 'map' && <MapPage personId={route.id} />}
        {route.page === 'people' && <PeoplePage />}
        {route.page === 'edit' && <EditPage key={route.id} id={route.id} />}
        {route.page === 'person' && <PersonPage key={route.id} id={route.id} />}
      </main>
      {sample && <footer>{t('sampleNotice')}</footer>}
    </div>
  );
}
