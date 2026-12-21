# Inside Postgres

Interactive lessons on PostgreSQL internals, with animated diagrams, browser-based practice and a documentation coverage tracker. The labs simulate database behavior.

## Local preview

Use Node.js 24 or later with built-in SQLite. No package installation is required.

```sh
node scripts/build.mjs
node scripts/validate-artifact.mjs
node test-practice.cjs
node test-worker.mjs
node scripts/local.mjs
```

Open http://127.0.0.1:8092/. The preview uses an in-memory database with examples. It does not connect to the private production database. Pass a directory containing the compressed manual bundles as the first argument to scripts/local.mjs to enable local reading.

## Project structure

- public/ contains the curriculum, player, diagrams, practice generator and coverage UI.
- worker/ contains the request handler, lesson queue and publishing checks.
- drizzle/ contains the database schema.
- scripts/ contains the build, preview, validation and manual indexing tools.
- AUTHORING.md describes how the scheduled tutor creates new lessons.

## Hosting

The private Site uses D1 for published lessons and learning summaries and R2 for the manual bundles. These resources, credentials and automation settings are external to Git. The hosting manifest identifies the existing private Site. Keep its owner-only access policy. For a separate deployment, configure your own Site identity and storage first.

The reference library uses the [PostgreSQL manuals](https://www.postgresql.org/docs/) under the [PostgreSQL license](https://www.postgresql.org/about/licence/). To rebuild the indexes, provide extracted PGDG documentation packages in directories named 14 through 19 under a shared directory. Run scripts/manuals.py and scripts/topics.py in that order with the shared directory as their argument.
