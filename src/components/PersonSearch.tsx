import { useId, useState, type KeyboardEvent } from 'react';
import { lifespan, relatives, searchPeople } from '../data/people';
import type { Person } from '../data/types';
import { useFamily, useLang } from '../family';
import { treeLink } from '../route';

const MAX_RESULTS = 8;

/** Finds a person by name and opens the tree around them. */
export function PersonSearch() {
  const { tree } = useFamily();
  const { t, nameOf } = useLang();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  const results = searchPeople(tree.people.values(), query).slice(0, MAX_RESULTS);
  const showList = open && query.trim() !== '';

  function choose(person: Person) {
    window.location.hash = treeLink(person.id);
    setQuery('');
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') setOpen(false);
    if (!showList || !results.length) return;
    if (event.key === 'Enter') choose(results[active]!);
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      event.preventDefault();
      setActive((active + step + results.length) % results.length);
    }
  }

  /** Tells apart people who share a name. */
  function hint(person: Person) {
    const years = lifespan(person);
    if (years) return <bdi dir="ltr">{years}</bdi>;
    return relatives(tree, person).parents.map(nameOf).join(', ');
  }

  return (
    <div className="search">
      <input
        id="person-search"
        type="search"
        role="combobox"
        autoComplete="off"
        aria-label={t('search.label')}
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && results.length ? `${listId}-${active}` : undefined}
        placeholder={t('search.placeholder')}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul id={listId} role="listbox" aria-label={t('search.label')}>
          {results.map((person, index) => (
            <li
              key={person.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Keeps focus in the field, so that blur does not close the list before the click.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(person)}
            >
              <b>{nameOf(person)}</b> <small>{hint(person)}</small>
            </li>
          ))}
          {!results.length && <li className="none">{t('search.none')}</li>}
        </ul>
      )}
    </div>
  );
}
