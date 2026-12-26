import { createClient } from '@supabase/supabase-js';
import type { FamilySource } from './source';
import type { Family, Person, Text } from './types';

const PHOTO_BUCKET = 'family-photos';
const PHOTO_LINK_SECONDS = 12 * 60 * 60;
const NOT_ALLOWED = '42501';

type FamilyDocument = { title: Text; startPerson: string; people: Person[]; families: Family[] };

/** Signed in, but not on the family's list. */
export class NotInvitedError extends Error {}

/** The key is the public one. What a visitor may read is decided in the database. */
export function connect(url: string, publicKey: string) {
  return createClient(url, publicKey, { auth: { flowType: 'pkce' } });
}

export type Database = ReturnType<typeof connect>;

export async function loadFamilyFrom(database: Database): Promise<FamilySource> {
  const { data, error } = await database.rpc('family_tree');
  if (error?.code === NOT_ALLOWED) throw new NotInvitedError();
  if (error) throw error;
  const document = data as FamilyDocument | null;
  if (!document) throw new Error('The database holds no family yet.');
  const people = await withPhotoLinks(database, document.people);
  return {
    title: document.title,
    startPerson: document.startPerson,
    tree: {
      people: new Map(people.map((person) => [person.id, person])),
      families: new Map(document.families.map((family) => [family.id, family])),
    },
  };
}

/** Photos are private files, so each needs a link that works for a limited time. */
async function withPhotoLinks(database: Database, people: Person[]): Promise<Person[]> {
  const paths = new Set(
    people.flatMap(({ portrait, photos }) => [...(portrait ? [portrait] : []), ...(photos ?? []).map(({ src }) => src)]),
  );
  if (!paths.size) return people;
  const { data } = await database.storage.from(PHOTO_BUCKET).createSignedUrls([...paths], PHOTO_LINK_SECONDS);
  // A photo without a link is left out; the tree is still worth showing.
  const links = new Map((data ?? []).flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl]] : [])));
  return people.map((person) => ({
    ...person,
    portrait: person.portrait && links.get(person.portrait),
    photos: person.photos?.flatMap((photo) => {
      const src = links.get(photo.src);
      return src ? [{ ...photo, src }] : [];
    }),
  }));
}
