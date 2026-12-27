import { useState } from 'react';
import { Avatar } from '../components/Avatar';
import { formatDate, inLang, relatives, searchPeople } from '../data/people';
import type { LifeEvent } from '../data/types';
import { useFamily, useLang } from '../family';
import { personLink } from '../route';

export function PeoplePage() {
  const { tree } = useFamily();
  const { t, lang, nameOf } = useLang();
  const [query, setQuery] = useState('');
  const [surname, setSurname] = useState('');
  const [status, setStatus] = useState('');
  const [order, setOrder] = useState('name');

  const everyone = [...tree.people.values()];
  // Filter on the Hebrew-first form, so that a choice survives a change of language.
  const surnameKey = (person: (typeof everyone)[number]) => inLang(person.surname, 'he');
  const surnames = new Map(
    everyone.filter(surnameKey).map((person) => [surnameKey(person), inLang(person.surname, lang)]),
  );

  const birthYear = (person: (typeof everyone)[number]) => person.birth?.date?.year ?? Infinity;
  const shown = (query.trim() ? searchPeople(everyone, query) : everyone)
    .filter((person) => !surname || surnameKey(person) === surname)
    .filter((person) => !status || person.living === (status === 'noDeath'))
    .sort((a, b) => {
      const [yearA, yearB] = [birthYear(a), birthYear(b)];
      if (order === 'birth' && yearA !== yearB) return yearA < yearB ? -1 : 1;
      return nameOf(a).localeCompare(nameOf(b), lang);
    });

  const when = (event?: LifeEvent) => (event?.date ? formatDate(event.date, lang) : '');
  const clear = () => {
    setQuery('');
    setSurname('');
    setStatus('');
  };

  return (
    <div className="page people">
      <h1>{t('people.title')}</h1>
      <form className="filters" onSubmit={(event) => event.preventDefault()}>
        <label>
          {t('people.filter')}
          <input id="filter-name" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label>
          {t('people.surname')}
          <select id="filter-surname" value={surname} onChange={(e) => setSurname(e.target.value)}>
            <option value="">{t('people.allSurnames')}</option>
            {[...surnames]
              .sort((a, b) => a[1].localeCompare(b[1], lang))
              .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label>
          {t('people.status')}
          <select id="filter-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('people.everyone')}</option>
            <option value="deceased">{t('people.deceased')}</option>
            <option value="noDeath">{t('people.noDeath')}</option>
          </select>
        </label>
        <label>
          {t('people.sort')}
          <select id="people-order" value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="name">{t('people.byName')}</option>
            <option value="birth">{t('people.byBirth')}</option>
          </select>
        </label>
      </form>
      <p role="status">{t('people.shown', { shown: shown.length, total: everyone.length })}</p>
      {shown.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th scope="col">{t('people.name')}</th>
              <th scope="col">{t('people.birth')}</th>
              <th scope="col">{t('people.death')}</th>
              <th scope="col">{t('people.parents')}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((person) => (
              <tr key={person.id}>
                <td>
                  <a href={personLink(person.id)}>
                    <Avatar person={person} />
                    {nameOf(person)}
                  </a>
                </td>
                <td data-label={t('people.birth')}>{when(person.birth)}</td>
                <td data-label={t('people.death')}>{when(person.death) || (!person.living && t('person.deceased'))}</td>
                <td data-label={t('people.parents')}>
                  {relatives(tree, person).parents.map(nameOf).join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>
          {t('people.none')} <button type="button" onClick={clear}>{t('people.clear')}</button>
        </p>
      )}
    </div>
  );
}
