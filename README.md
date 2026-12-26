# Family tree site

An interactive family tree in Hebrew and English. This first version is read-only and runs on an
invented family.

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
| `src/data/source.ts` | The one place data comes from. Supabase will replace the sample here. |
| `src/data/gedcom.ts` | Reads GEDCOM 5.5.1, including MyHeritage exports. |
| `src/data/privacy.ts` | Hides the details of anyone without a recorded death. |
| `src/tree/layout.ts` | Works out where cards and lines go. No drawing, so it is easy to test. |
| `src/tree/TreeCanvas.tsx` | Draws the tree, with pan and zoom. |
| `src/map/journeys.ts` | Turns recorded places into journeys and moves between places. |
| `src/map/WorldMap.tsx` | Draws the map. Coastlines ship with the site, so no map service is contacted. |
| `src/pages/` | Tree, map, people list and person page. |

`privacy.ts` decides what the pages show; it does not protect data that has already reached the
browser. Before real data is used, the database must apply the same rule on its side.

To check the layout against a real file without committing it:

```
GEDCOM=/path/to/file.ged npx vitest run tests/layout.test.ts
```

## Next

1. Sign-in and the real data, in Supabase.
2. Photos, documents and research findings, each marked as proven or a theory.
3. Invitations, editing by role and a change log.

The map needs positions for places (`MAP`, `LATI` and `LONG` in GEDCOM). MyHeritage exports leave them
out, so the real import will need a list of the family's places.

The full plan is in `claude-code-instructions-family-genealogy-app.md`. Two choices differ from it:
Supabase takes the place of a custom Express server, and styling is plain CSS instead of Tailwind.
