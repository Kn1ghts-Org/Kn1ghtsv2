# KN1GHTS

This static site contains Home, Crew, Fieldwork, CTF Atlas, Field Manual, and Access.

```sh
npm ci
npm run dev
npm run build
```

The build is written to `dist/`. Serve it with directory indexes enabled.

GSAP handles the opening titles, hero artwork, typography, scroll scenes, and transitions. The opening plays once per tab session and can be skipped. Barba preserves the header and footer between internal routes and releases page-specific listeners and rendering loops on exit. The helix is generated from ribbon geometry in `src/sculpture.js` and uses a Canvas renderer when WebGL is unavailable. The opening and hero share the supplied KN1GHTS emblem. The hero emblem responds to pointer and scroll input.

`src/network.js` contains the atlas profiles and positions. Its edges are an illustrative layout, not statements of team affiliations. `src/water.js` uses a damped height field for pointer and touch ripples.

Competition entries and technical writeups are in `fieldwork/index.html`. Roster copy, public links, and skills are in `team/index.html`.

## Accounts and database

Passkey accounts, saved solves, the contact inbox and the editor tools need a database. The site uses
[Turso](https://turso.tech) (libSQL, SQLite-compatible), so the SQL in `drizzle/` runs unchanged and is applied
automatically on the first request.

Set these environment variables in the Vercel project (Settings → Environment Variables), then redeploy:

| Variable | Value |
| --- | --- |
| `TURSO_DATABASE_URL` | The database URL, e.g. `libsql://kn1ghts-<org>.turso.io` |
| `TURSO_AUTH_TOKEN` | A token from `turso db tokens create <database>` |
| `KN1GHTS_EDITOR_HANDLES` | Comma-separated passkey handles that may publish events and challenges and read the contact inbox |

Register an editor's handle on the site before adding it to `KN1GHTS_EDITOR_HANDLES`, so nobody else can claim it.

Without `TURSO_DATABASE_URL` the site still works: the weekly challenge can be solved, and the account pages say
that accounts are not enabled yet.

`npm run dev` uses an in-memory SQLite database that resets on restart. Start it with
`KN1GHTS_EDITOR_HANDLES=yourhandle npm run dev` to try the editor tools. Passkeys need `https://` or `localhost`,
so open the dev server at `http://localhost:5173`, not a LAN address.

The primary button adapts JasonMep's [Uiverse button](https://uiverse.io/JasonMep/modern-dragon-25), under MIT. See `public/credits.txt` and `public/licenses/`.
