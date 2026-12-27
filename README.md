# Family tree site

An interactive family tree in Hebrew and English: a home page, the tree, a map of the family's moves, a
timeline and a page for each person, with a form to edit their details. Without a database it shows an
invented family, and edits stay in the browser. With one, visitors sign in and see the real tree, which
is read-only for now.

```
npm install
npm run dev      # local site with live reload
npm test
npm run build    # static site in dist/
```

## No real family data in this repository

The repository is public. Never commit a real GEDCOM file, photos, names or documents.
`.gitignore` blocks `*.ged` apart from the invented sample, but it is only a safety net.

## How it fits together

| Path | What it does |
| --- | --- |
| `src/data/source.ts` | The invented family, used when no database is set up. |
| `src/data/database.ts` | Reads the real tree and photo links from Supabase. |
| `src/SignedInFamily.tsx` | Sign-in form, and what someone who was not invited sees. |
| `supabase/migrations/` | The database, including the rule that hides details of living people. |
| `src/data/gedcom.ts` | Reads GEDCOM 5.5.1, including MyHeritage exports. |
| `src/data/privacy.ts` | Hides the details of anyone without a recorded death. |
| `src/data/edits.ts` | Edits, kept apart from the tree and laid over it. An `EditStore` says where they are saved. |
| `src/tree/layout.ts` | Works out where cards and lines go. No drawing, so it is easy to test. |
| `src/tree/TreeCanvas.tsx` | Draws the tree, with pan and zoom. |
| `src/map/journeys.ts` | Turns recorded places into journeys and moves between places. |
| `src/timeline/lifetimes.ts` | Works out who is known to have been alive in a year. |
| `src/map/WorldMap.tsx` | Draws the map. Coastlines ship with the site, so no map service is contacted. |
| `src/pages/` | Home, tree, map, timeline, people list and person page. |

`privacy.ts` covers trees that the site reads by itself. For real data the database applies the same rule,
so details of living people never reach the browser. `tests/database.test.ts` checks that the two agree.

## Setting up the real site

1. Create a Supabase project and run the files in `supabase/migrations/` in its SQL editor, in order.
2. Load the tree with `select family.load('…'::jsonb)`. The document has the shape of `FamilyDocument` in
   `src/data/database.ts`. Upload photos to the private bucket `family-photos`, under the paths that the
   document uses.
3. For each person invited, add the address in lower case with
   `insert into family.members (email) values ('…')`, and create their user in Authentication. Turn off
   public sign-ups.
4. Copy `.env.example` to `.env.local`, fill in the two public values, then run `npm run build`. Host
   `dist/` anywhere that serves static files.

Sign-in uses a password, or Google once that provider is set up. Email links are left out because
Supabase's own mail service only writes to members of the project's team.

To test the database rules in an empty Postgres:

```
TEST_DATABASE_URL=postgres://… npx vitest run tests/database.test.ts
```

To check the layout against a real file without committing it:

```
GEDCOM=/path/to/file.ged npx vitest run tests/layout.test.ts
```

## Next

1. Documents and research findings, each marked as proven or a theory.
2. Editing in the signed-in site: an `EditStore` for Supabase that checks the member's role, then
   invitations and a change log.

The map needs positions for places (`MAP`, `LATI` and `LONG` in GEDCOM). MyHeritage exports leave them
out, so the real import will need a list of the family's places.

The full plan is in `claude-code-instructions-family-genealogy-app.md`. Two choices differ from it:
Supabase takes the place of a custom Express server, and styling is plain CSS instead of Tailwind.
