import { useState } from 'react';
import { Avatar } from '../components/Avatar';
import { FamilyLinks } from '../components/FamilyLinks';
import { lifespan } from '../data/people';
import { useFamily, useLang } from '../family';
import { personLink, treeLink } from '../route';
import type { View } from '../tree/layout';
import { TreeCanvas } from '../tree/TreeCanvas';

const VIEWS: View[] = ['family', 'ancestors', 'descendants'];

export function TreePage({ requestedId }: { requestedId?: string }) {
  const { tree, startPerson } = useFamily();
  const { t, nameOf } = useLang();
  const [view, setView] = useState<View>('family');
  const [selectedId, setSelectedId] = useState<string>();

  const focus = tree.people.get(requestedId ?? '') ?? tree.people.get(startPerson)!;
  const selected = selectedId ? tree.people.get(selectedId) : undefined;

  return (
    <div className="tree-page">
      <h1 className="visually-hidden">{t('tree.label', { name: nameOf(focus) })}</h1>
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
      {/* A new focus or view starts from its own default branches and position. */}
      <TreeCanvas
        key={`${focus.id}-${view}`}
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
              <bdi dir="ltr">{lifespan(selected)}</bdi>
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
          </div>
          {selected.redacted && <p>{t('person.redacted')}</p>}
          <FamilyLinks person={selected} linkTo={treeLink} />
        </aside>
      )}
    </div>
  );
}
