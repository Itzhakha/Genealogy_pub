import { useState, type FormEvent } from 'react';
import {
  dateFields,
  dateFrom,
  knownPlaces,
  type DateFields,
  type PersonEdit,
} from '../data/edits';
import { asText } from '../data/gedcom';
import { inLang, relatives } from '../data/people';
import type { LifeEvent, Person, Text } from '../data/types';
import { useFamily, useLang, type FamilyEditor } from '../family';
import { personLink } from '../route';

const EVENTS = ['birth', 'death', 'burial'] as const;
type EventKey = (typeof EVENTS)[number];
type EventFields = DateFields & { place: string };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function EditPage({ id }: { id: string }) {
  const { tree, editor } = useFamily();
  const { t } = useLang();
  const person = tree.people.get(id);
  if (person && editor) return <EditForm person={person} editor={editor} />;
  return (
    <div className="page">
      <h1>{t(person ? 'edit.unavailable' : 'person.notFound')}</h1>
      {person && <p>{t('edit.unavailableAbout')}</p>}
      <a className="button" href={person ? personLink(id) : '#tree'}>{t(person ? 'edit.back' : 'person.toTree')}</a>
    </div>
  );
}

function EditForm({ person, editor }: { person: Person; editor: FamilyEditor }) {
  const { tree } = useFamily();
  const { t, lang, nameOf } = useLang();

  // The form keeps what it opened with, so that only fields the visitor touched are saved.
  const [before] = useState(() => {
    const event = (value?: LifeEvent): EventFields => ({ ...dateFields(value?.date), place: inLang(value?.place, lang) });
    return {
      givenHe: person.given.he ?? '',
      surnameHe: person.surname.he ?? '',
      givenEn: person.given.en ?? '',
      surnameEn: person.surname.en ?? '',
      deceased: !person.living,
      birth: event(person.birth),
      death: event(person.death),
      burial: event(person.burial),
      occupation: person.occupation ?? '',
      notes: person.notes ?? '',
      divorced: Object.fromEntries(person.families.map((id) => [id, tree.families.get(id)!.divorced ?? false])),
    };
  });
  const [fields, setFields] = useState(before);
  const [places] = useState(() => knownPlaces(tree));
  const [badDate, setBadDate] = useState<EventKey>();
  const [state, setState] = useState<'open' | 'saving' | 'failed'>('open');

  const set = (change: Partial<typeof fields>) => setFields((current) => ({ ...current, ...change }));

  function changedEvent(key: EventKey): LifeEvent | null | 'same' | 'invalid' {
    const { place: placeBefore, ...dateBefore } = before[key];
    const { place: typed, ...dateNow } = fields[key];
    const name = typed.trim();
    if (name === placeBefore && same(dateNow, dateBefore)) return 'same';
    // An untouched date stays as recorded, since the fields cannot show every kind of date.
    const date = same(dateNow, dateBefore) ? person[key]?.date : dateFrom(dateNow);
    if (date === 'invalid') return 'invalid';
    const place = name === placeBefore ? person[key]?.place : name ? (places.get(name) ?? asText(name)) : undefined;
    return date || place ? { ...(date && { date }), ...(place && { place }) } : null;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const change: PersonEdit = {};
    const name = (he: string, en: string): Text => ({
      ...(he.trim() && { he: he.trim() }),
      ...(en.trim() && { en: en.trim() }),
    });
    const given = name(fields.givenHe, fields.givenEn);
    const surname = name(fields.surnameHe, fields.surnameEn);
    if (!same(given, name(before.givenHe, before.givenEn))) change.given = given;
    if (!same(surname, name(before.surnameHe, before.surnameEn))) change.surname = surname;
    if (fields.deceased !== before.deceased) change.living = !fields.deceased;
    if (fields.occupation.trim() !== before.occupation) change.occupation = fields.occupation.trim() || null;
    if (fields.notes.trim() !== before.notes) change.notes = fields.notes.trim() || null;
    for (const key of fields.deceased ? EVENTS : (['birth'] as const)) {
      const value = changedEvent(key);
      if (value === 'invalid') {
        setBadDate(key);
        document.getElementById(`${key}-year`)?.focus();
        return;
      }
      if (value !== 'same') change[key] = value;
    }
    setBadDate(undefined);
    setState('saving');
    try {
      if (Object.keys(change).length) await editor.savePerson(person.id, change);
      for (const [id, divorced] of Object.entries(fields.divorced)) {
        if (divorced !== before.divorced[id]) await editor.saveFamily(id, { divorced });
      }
      window.location.hash = personLink(person.id);
    } catch {
      setState('failed');
    }
  }

  const text = (key: 'givenHe' | 'surnameHe' | 'givenEn' | 'surnameEn' | 'occupation', dir?: 'rtl' | 'ltr') => (
    <label>
      {t(`edit.${key}`)}
      <input name={key} dir={dir} value={fields[key]} onChange={(event) => set({ [key]: event.target.value })} />
    </label>
  );

  const monthName = new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-GB', { month: 'long', timeZone: 'UTC' });
  const eventFields = (key: EventKey) => {
    const value = fields[key];
    const change = (part: Partial<EventFields>) => set({ [key]: { ...value, ...part } });
    return (
      <fieldset key={key}>
        <legend>{t(`edit.${key}`)}</legend>
        <div className="date-fields">
          <label>
            {t('edit.day')}
            <input
              name={`${key}-day`}
              inputMode="numeric"
              maxLength={2}
              value={value.day}
              onChange={(event) => change({ day: event.target.value.trim() })}
            />
          </label>
          <label>
            {t('edit.month')}
            <select name={`${key}-month`} value={value.month} onChange={(event) => change({ month: event.target.value })}>
              <option value="" />
              {Array.from({ length: 12 }, (_, index) => (
                <option key={index} value={index + 1}>{monthName.format(new Date(Date.UTC(2000, index, 1)))}</option>
              ))}
            </select>
          </label>
          <label>
            {t('edit.yearField')}
            <input
              id={`${key}-year`}
              name={`${key}-year`}
              inputMode="numeric"
              maxLength={4}
              aria-invalid={badDate === key}
              aria-describedby={badDate === key ? `${key}-problem` : undefined}
              value={value.year}
              onChange={(event) => change({ year: event.target.value.trim() })}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              name={`${key}-about`}
              checked={value.about}
              onChange={(event) => change({ about: event.target.checked })}
            />
            {t('edit.about')}
          </label>
        </div>
        {badDate === key && <p id={`${key}-problem`} className="problem" role="alert">{t('edit.badDate')}</p>}
        <label>
          {t('edit.place')}
          <input
            name={`${key}-place`}
            list="known-places"
            value={value.place}
            onChange={(event) => change({ place: event.target.value })}
          />
        </label>
      </fieldset>
    );
  };

  const partners = relatives(tree, person).unions.flatMap(({ family, partner }) => (partner ? [{ family, partner }] : []));

  return (
    <form className="page edit" onSubmit={(event) => void submit(event)}>
      <h1>{t('edit.title', { name: nameOf(person) })}</h1>
      <p>{t('edit.intro')}</p>
      <datalist id="known-places">
        {[...new Set([...places.values()].map((place) => inLang(place, lang)))].sort().map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <fieldset>
        <legend>{t('edit.name')}</legend>
        <div className="pair">
          {text('givenHe', 'rtl')}
          {text('surnameHe', 'rtl')}
          {text('givenEn', 'ltr')}
          {text('surnameEn', 'ltr')}
        </div>
      </fieldset>
      {eventFields('birth')}
      <label className="check">
        <input
          type="checkbox"
          name="deceased"
          checked={fields.deceased}
          onChange={(event) => set({ deceased: event.target.checked })}
        />
        {t('edit.deceased')}
      </label>
      {fields.deceased ? <>{eventFields('death')}{eventFields('burial')}</> : <p className="note">{t('edit.livingNote')}</p>}
      {partners.length > 0 && (
        <fieldset>
          <legend>{t('edit.partners')}</legend>
          {partners.map(({ family, partner }) => (
            <label key={family.id} className="check">
              <input
                type="checkbox"
                name={`divorced-${family.id}`}
                checked={fields.divorced[family.id]}
                onChange={(event) => set({ divorced: { ...fields.divorced, [family.id]: event.target.checked } })}
              />
              {t('edit.divorcedFrom', { name: nameOf(partner) })}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend>{t('edit.more')}</legend>
        {text('occupation')}
        <label>
          {t('edit.notes')}
          <textarea name="notes" rows={6} value={fields.notes} onChange={(event) => set({ notes: event.target.value })} />
        </label>
      </fieldset>
      {state === 'failed' && <p className="problem" role="alert">{t('edit.failed')}</p>}
      <div className="actions">
        <button type="submit" className="button" disabled={state === 'saving'}>{t('edit.save')}</button>
        <a className="button quiet" href={personLink(person.id)}>{t('edit.cancel')}</a>
      </div>
    </form>
  );
}
