import { Avatar } from '../components/Avatar';
import { PhotoGallery } from '../components/PhotoGallery';
import { FamilyLinks } from '../components/FamilyLinks';
import { Lifespan } from '../components/Lifespan';
import { formatDate, inLang, otherName, relatives } from '../data/people';
import type { LifeEvent } from '../data/types';
import { useFamily, useLang } from '../family';
import { journeyOf } from '../map/journeys';
import { editLink, mapLink, personLink, treeLink } from '../route';

export function PersonPage({ id }: { id: string }) {
  const { tree, editor } = useFamily();
  const { t, lang, nameOf } = useLang();
  const person = tree.people.get(id);

  if (!person) {
    return (
      <div className="page">
        <h1>{t('person.notFound')}</h1>
        <a className="button" href="#tree">{t('person.toTree')}</a>
      </div>
    );
  }

  const describe = (event: LifeEvent) =>
    [event.date && formatDate(event.date, lang), inLang(event.place, lang)].filter(Boolean).join(', ');

  const events: { key: string; title: string; text: string }[] = [];
  if (person.birth) events.push({ key: 'birth', title: t('person.born'), text: describe(person.birth) });
  person.residences.forEach((residence, index) =>
    events.push({ key: `lived-${index}`, title: t('person.lived'), text: describe(residence) }),
  );
  if (person.occupation) {
    events.push({ key: 'occupation', title: t('person.occupation'), text: person.occupation });
  }
  for (const { family, partner } of relatives(tree, person).unions) {
    if (family.marriage) {
      const title = partner ? t('person.marriedTo', { name: nameOf(partner) }) : t('person.married');
      events.push({ key: family.id, title, text: describe(family.marriage) });
    }
    if (family.divorced) {
      const text = partner ? t('person.divorcedFrom', { name: nameOf(partner) }) : '';
      events.push({ key: `${family.id}-divorce`, title: t('person.divorced'), text });
    }
  }
  if (!person.living) {
    const text = person.death ? describe(person.death) : t('person.noDeathDetails');
    events.push({ key: 'death', title: t('person.died'), text });
  }
  if (person.burial) events.push({ key: 'burial', title: t('person.buried'), text: describe(person.burial) });

  const hasDetails = events.length > 0 || Boolean(person.notes);
  // Only edits can add these to someone whose details are hidden, and edits are private.
  const hasPrivateDetails = person.birth || person.occupation || person.notes;

  return (
    <article className="page person">
      <div className="person-head">
        <Avatar person={person} />
        <div>
          <h1>{nameOf(person)}</h1>
          <p>
            {otherName(person, lang) && <bdi>{otherName(person, lang)}</bdi>}
            <span><Lifespan person={person} /></span>
          </p>
        </div>
        <a className="button" href={treeLink(person.id)}>{t('person.showInTree')}</a>
        {journeyOf(tree, person).length > 0 && (
          <a className="button quiet" href={mapLink(person.id)}>{t('person.showOnMap')}</a>
        )}
        {editor && <a className="button quiet" href={editLink(person.id)}>{t('person.edit')}</a>}
      </div>
      <div className="person-body">
        <section>
          <h2>{t('person.life')}</h2>
          {events.length > 0 && (
            <dl>
              {events.map(({ key, title, text }) => (
                <div key={key}>
                  <dt>{title}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          )}
          {person.notes && <p className="notes" dir="auto">{person.notes}</p>}
          {person.redacted && (
            <p className="note">{t(hasPrivateDetails ? 'person.onlyYou' : 'person.redacted')}</p>
          )}
          {!person.redacted && !hasDetails && <p>{t('person.noDetails')}</p>}
        </section>
        <section>
          <h2>{t('person.family')}</h2>
          <FamilyLinks person={person} linkTo={personLink} />
        </section>
      </div>
      {person.photos && person.photos.length > 0 && <PhotoGallery photos={person.photos} />}
    </article>
  );
}
