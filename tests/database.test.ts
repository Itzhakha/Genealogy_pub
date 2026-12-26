import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseGedcom } from '../src/data/gedcom';
import { redactLiving } from '../src/data/privacy';
import type { Family, Person } from '../src/data/types';

/**
 * Runs the migration in an empty Postgres and checks who can read what. Give an empty database:
 * TEST_DATABASE_URL=postgres://… npx vitest run tests/database.test.ts
 */
const url = process.env.TEST_DATABASE_URL;
const file = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

function sql(input: string): string {
  return execFileSync('psql', [url!, '-qAt', '-v', 'ON_ERROR_STOP=1'], {
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 1e8,
  }).trim();
}

const USERS = {
  member: '00000000-0000-0000-0000-000000000001',
  stranger: '00000000-0000-0000-0000-000000000002',
  unconfirmed: '00000000-0000-0000-0000-000000000003',
};
const as = (user: keyof typeof USERS, query: string) =>
  sql(`set request.jwt.claim.sub = '${USERS[user]}'; set role authenticated; ${query}`);

/** What a value looks like after travelling as JSON. */
const plain = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;
const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((item) => [item.id, item]));

describe.runIf(url)('database', () => {
  const tree = parseGedcom(file('../src/data/sample-family.ged'));
  const deceased = [...tree.people.values()].filter((person) => !person.living);
  const living = [...tree.people.values()].filter((person) => person.living);
  Object.assign(deceased[0]!, { portrait: 'face.jpg', photos: [{ src: 'grave.jpg', caption: { en: 'Grave' } }] });
  deceased[1]!.photos = [{ src: 'both.jpg', caption: {} }];
  Object.assign(living[0]!, { portrait: 'living.jpg', photos: [{ src: 'both.jpg', caption: {} }] });

  beforeAll(() => {
    sql(file('./support/supabase-stub.sql'));
    const folder = new URL('../supabase/migrations/', import.meta.url);
    for (const name of readdirSync(folder).sort()) sql(readFileSync(new URL(name, folder), 'utf8'));
    // The full tree goes in, details of living people included: the database must hold them back.
    const doc = JSON.stringify({
      title: { he: 'משפחה', en: 'Family' },
      startPerson: 'I14',
      people: [...tree.people.values()],
      families: [...tree.families.values()],
    });
    sql(`
      select family.load($doc$${doc}$doc$);
      insert into family.members (email) values ('member@example.com'), ('unconfirmed@example.com');
      insert into auth.users values
        ('${USERS.member}', 'Member@Example.com', now()),
        ('${USERS.stranger}', 'stranger@example.com', now()),
        ('${USERS.unconfirmed}', 'unconfirmed@example.com', null);
      insert into storage.objects
        select 'family-photos', unnest(array['face.jpg', 'grave.jpg', 'both.jpg', 'living.jpg', 'loose.jpg']);
      insert into storage.objects values ('other', 'face.jpg');
    `);
  });

  it('gives members exactly the tree that the privacy rule allows', () => {
    const answer = JSON.parse(as('member', 'select public.family_tree()')) as {
      people: Person[];
      families: Family[];
      startPerson: string;
    };
    const allowed = redactLiving(tree);
    expect(byId(answer.people)).toEqual(byId(plain([...allowed.people.values()])));
    expect(byId(answer.families)).toEqual(byId(plain([...allowed.families.values()])));
    expect(answer.startPerson).toBe('I14');
  });

  it('refuses strangers, unconfirmed addresses and visitors who are not signed in', () => {
    expect(() => as('stranger', 'select public.family_tree()')).toThrow(/not a member/);
    expect(() => as('unconfirmed', 'select public.family_tree()')).toThrow(/not a member/);
    expect(() => sql('set role anon; select public.family_tree()')).toThrow(/permission denied/);
    expect(() => sql('set role authenticated; select public.family_tree()')).toThrow(/not a member/);
  });

  it('lets no one read or change the tables themselves', () => {
    for (const table of ['people', 'families', 'members', 'settings']) {
      expect(() => as('member', `select * from family.${table}`)).toThrow(/permission denied/);
    }
    expect(() => as('member', `select family.load('{}')`)).toThrow(/permission denied/);
    expect(() => as('member', `insert into family.members values ('stranger@example.com')`)).toThrow(
      /permission denied/,
    );
  });

  it('opens photos of the deceased only, and only to members', () => {
    const photos = 'select name from storage.objects order by name';
    expect(as('member', photos).split('\n')).toEqual(['face.jpg', 'grave.jpg']);
    expect(as('stranger', photos)).toBe('');
    expect(sql(`set role anon; ${photos}`)).toBe('');
  });
});
