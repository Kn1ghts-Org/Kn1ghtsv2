# KN1GHTS

This static site contains Home, Crew, Fieldwork, CTF Atlas, Field Manual, and Access.

```sh
npm ci
npm run dev
npm run build
```

The build is written to `dist/`. Serve it with directory indexes enabled.

GSAP handles the illustrated opening, hero artwork, typography, scroll scenes, and transitions. The opening plays once per tab session and can be skipped. Barba preserves the header and footer between internal routes and releases page-specific listeners and rendering loops on exit. The helix is generated from ribbon geometry in `src/sculpture.js` and uses a Canvas renderer when WebGL is unavailable. The opening and hero share the supplied KN1GHTS emblem. The hero emblem responds to pointer and scroll input.

`src/network.js` contains the atlas profiles and positions. Its edges are an illustrative layout, not statements of team affiliations. `src/water.js` uses a damped height field for pointer and touch ripples.

Competition entries and case files are in `fieldwork/index.html`. Roster copy, public links, and skills are in `team/index.html`.

The public Vercel site links to the private KN1GHTS site for ChatGPT sign-in. The invitation button opens an email draft for visitors to send.

The primary button adapts JasonMep's [Uiverse button](https://uiverse.io/JasonMep/modern-dragon-25), under MIT. See `public/credits.txt` and `public/licenses/`.

The Vercel project builds from the `main` branch and publishes `dist/`. Each page is a separate HTML entry point.
