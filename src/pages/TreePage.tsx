import { useState } from 'react';
import { Avatar, ShowPortraits } from '../components/Avatar';
import { FamilyLinks } from '../components/FamilyLinks';
import { Lifespan } from '../components/Lifespan';
import { useFamily, useLang } from '../family';
import { editLink, personLink, treeLink } from '../route';
import type { View } from '../tree/layout';
import { TreeCanvas } from '../tree/TreeCanvas';

const STORAGE_KEY = 'family-tree-portraits';

function savedChoice(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'hidden';
  } catch {
    return true; // Storage can be blocked; the choice then lasts for this visit only.
  }
}

const VIEWS: View[] = ['family', 'ancestors', 'descendants'];

export function TreePage({ requestedId }: { requestedId?: string }) {
  const { tree, startPerson, editor } = useFamily();
  const { t, nameOf } = useLang();
  const [view, setView] = useState<View>('family');
  const [portraits, setPortraits] = useState(savedChoice);
  const hasPortraits = [...tree.people.values()].some((person) => person.portrait);
  const [selectedId, setSelectedId] = useState<string>();

  const focus = tree.people.get(requestedId ?? '') ?? tree.people.get(startPerson)!;
  const selected = selectedId ? tree.people.get(selectedId) : undefined;

  function togglePortraits() {
    setPortraits(!portraits);
    try {
      localStorage.setItem(STORAGE_KEY, portraits ? 'hidden' : 'shown');
    } catch {
      // See savedChoice.
    }
  }

  return (
    <ShowPortraits value={portraits}>
      <div className="tree-page">
        <h1 className="visually-hidden">{t('tree.label', { name: nameOf(focus) })}</h1>
        <div className="tree-options">
          <div className="views" role="group" aria-label={t('tree.view')}>
            {VIEWS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
              >
                {t(`tree.${option}`)}
              </button>
            ))}
          </div>
          {hasPortraits && (
            <button type="button" className="portraits" role="switch" aria-checked={portraits} onClick={togglePortraits}>
              <i aria-hidden="true" />
              {t('tree.portraits')}
            </button>
          )}
        </div>
        <TreeCanvas
          focusId={focus.id}
          view={view}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
        {selected && (
          <aside aria-label={nameOf(selected)}>
            <div className="aside-head">
              <Avatar person={selected} />
              <div>
                <h2>{nameOf(selected)}</h2>
                <Lifespan person={selected} />
              </div>
              <button
                type="button"
                className="close"
                aria-label={t('tree.close')}
                onClick={() => setSelectedId(undefined)}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" /></svg>
              </button>
            </div>
            <div className="actions">
              {selected.id !== focus.id && (
                <a className="button" href={treeLink(selected.id)}>
                  {t('tree.centre', { name: nameOf(selected) })}
                </a>
              )}
              <a className="button quiet" href={personLink(selected.id)}>{t('tree.profile')}</a>
              {editor && <a className="button quiet" href={editLink(selected.id)}>{t('person.edit')}</a>}
            </div>
            {selected.redacted && <p>{t('person.redacted')}</p>}
            <FamilyLinks person={selected} linkTo={treeLink} />
          </aside>
        )}
      </div>
    </ShowPortraits>
  );
}
