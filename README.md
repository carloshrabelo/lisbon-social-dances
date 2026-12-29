<p align="center">
  <img src="docs/assets/logo_new.png" alt="Lisbon Dance with Pas de Deux" width="140" />
</p>

<h1 align="center">Lisbon Dance with Pas de Deux</h1>

<p align="center">
  Calendar of social dance practices, parties and events in Lisbon, in partnership with <a href="https://pasdedeux.pt/">Pas de Deux</a> — an installable PWA with style filters, a map and offline support.
  <br />
  <a href="https://lisbondance.com/"><strong>lisbondance.com</strong></a>
  <br />
  <sub><strong>English</strong> · <a href="README-PT.md">Português</a></sub>
</p>

<p align="center">
  <a href="https://github.com/carloshrabelo/lisbon-social-dances/actions/workflows/deploy.yml"><img alt="Deploy" src="https://github.com/carloshrabelo/lisbon-social-dances/actions/workflows/deploy.yml/badge.svg?branch=main" /></a>
  <img alt="Status: active" src="https://img.shields.io/badge/status-active-brightgreen" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript 7" src="https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" />
  <img alt="Zustand 5" src="https://img.shields.io/badge/Zustand-5-443E38" />
  <img alt="TanStack Query 5" src="https://img.shields.io/badge/TanStack_Query-5-FF4154?logo=reactquery&logoColor=white" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white" />
  <img alt="pnpm 11" src="https://img.shields.io/badge/pnpm-11-F69220?logo=pnpm&logoColor=white" />
  <img alt="Node 22" src="https://img.shields.io/badge/Node-22-5FA04E?logo=nodedotjs&logoColor=white" />
</p>

---

## Screenshots

### Desktop

| List and map | Event details | Dark theme with a filter |
|---|---|---|
| ![Event list with the sidebar on the left and the map on the right](docs/screenshots/en/desktop.png) | ![Event details opened from the list, above the map with the pin highlighted](docs/screenshots/en/desktop-details.png) | ![Dark theme with the Latinas filter on](docs/screenshots/en/desktop-dark.png) |

### Mobile

| List | Filters | Details | Explore (map) |
|---|---|---|---|
| ![Event list on mobile, with the Now badge on the event in progress](docs/screenshots/en/mobile.png) | ![Filters in a bottom sheet, with the Latinas group selected](docs/screenshots/en/mobile-filters.png) | ![Full-screen event details](docs/screenshots/en/mobile-details.png) | ![Explore page: day strip on top, map and event carousel below](docs/screenshots/en/mobile-map.png) |

| Dark theme | Export |
|---|---|
| ![List in the dark theme](docs/screenshots/en/mobile-dark.png) | ![Export menu open: day screenshot, week screenshot and week as text](docs/screenshots/en/mobile-export.png) |

## Features

- **Day-by-day feed** starting today, loaded in 2-week windows with infinite scroll; Today / Tomorrow / Other date shortcuts (the last opens the calendar), plus Yesterday in the small hours or when the focused day is yesterday; until 05:00 the calendar's "today" is still the night before. A day strip (including the previous week; the active day always stays in the center) and a month calendar, which changes month by swiping sideways on mobile and tablet. The active day follows the scroll and is kept when switching between the list and the map.
- **Style filters** (in the sidebar on desktop; in a bottom sheet on mobile and tablet), cumulative and stored in the URL (`?genres=salsa,forro`). Groups 🇩🇴 **Latinas** (Salsa, Salsa Cubana, Bachata, Merengue), 🇦🇴 **Afro** (Kizomba, Semba, Urban Kiz), 🇧🇷 **BR** (Forró, Zouk, Samba), 🇺🇸 **American** (Swing, Balboa, Blues, West Coast Swing) and 🌹 **Salão** (Tango, Bolero), plus Traditional and Other. Balboa also shows up under the Swing filter; Shag and Lindy Hop count as Swing.
- **Map** with the day's events: from 1280px, in a column next to the list (hovering a card highlights its pin and vice versa); on mobile and tablet, on the **Explore** page (`/map`), with the day strip on top and the events in a carousel below (titles up to 2 lines). The map fetches its own dates: the strip loads more days when it reaches the end and the calendar jumps to any date, regardless of what the list has already loaded. The visible card is focused on the map, tapping a pin brings up its card and tapping the card opens the details.
- **Event details**: in the map column on desktop, in a drawer page on mobile, with the full description. Shareable link (`/event/<date>-<name>-<hash>/`, with a static page), directions in the device's navigation app and "Add to calendar".
- **Distance** to each event, once the user allows location access.
- **"Now" badge** on the card of events in progress.
- **Cancelled and postponed events** flagged from the calendar title.
- **Export** (floating button on the list, hidden while the page scrolls): image of the focused day, image of the week (that day plus the next 6) or the week as text, with the same filters as the list. On mobile it opens the system share sheet; on desktop it downloads the PNG or copies the text.
- **Light and dark theme** (follows the system or set manually).
- **Portuguese (pt-BR) and English (en-US)**: the language comes from the browser (any `pt-*` → pt-BR; everything else → en-US) or is chosen in About. Dates, times, distances and lists are formatted with `Intl`.
- **Add to calendar** without signing in (prefilled Google Calendar or an `.ics` for Apple/Outlook) and **change alerts** for added events (time, venue, cancellation), stored on the device.
- **Share** through the system menu or by copying the link.
- **Community**: other calendars, groups and profiles; the Pas de Deux calendars can be subscribed to in Google Calendar (Android), Apple Calendar (iPhone/Mac, `webcal://`) or via an `.ics` link.
- **Cookieless analytics** (GoatCounter): page views, clicks marked with `data-track` (filters, dates, opened events, calendar, share, directions, map, community) and visit recurrence, with no identifier. Off without `VITE_GOATCOUNTER_CODE`.
- **PWA**: installable (install prompt with the browser's invitation, or instructions on iPhone/iPad; once dismissed, it only comes back after 30 days), opens offline with the last loaded events and updates itself on every deploy.

## Data and credits

- Events from the public calendar of [pasdedeux.pt](https://pasdedeux.pt/), maintained by [@ateterca](https://www.instagram.com/ateterca/), read through the Google Calendar API.
- Also the public tango calendar (`agendatangolx@gmail.com`, from the [tangolx.com](https://www.tangolx.com/) agenda) and the European traditional dances calendar (`europeias.agenda@gmail.com`, maintained by Luís Manuel Guerra), in the same list. Each has an adapter (`src/domain/calendarSources.ts`) that converts the event to the main calendar's format (tag, name and price in the title; venue; time). Traditional dances include events outside Lisbon.
- Map and coordinates: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (OSM tiles, Nominatim and Photon).
- Built by [carloshrabelo.dev](https://carloshrabelo.dev/).

## Stack

React 19 · TypeScript 7 · Vite 8 (Rolldown) · React Router 8 (data router) · TanStack Query 5 (server data, persisted offline) · Zustand 5 (app state) · Tailwind CSS v4 · Leaflet / react-leaflet · vite-plugin-pwa (Workbox) · DOMPurify · Phosphor Icons · Vitest + Testing Library · Playwright + axe · oxlint / oxfmt · Knip · pnpm.

Rationale for each choice, limitations and recommendations: [`Stack.MD`](Stack.MD) (in Portuguese).

### State

- **Server data** (events, geocoding): TanStack Query, saved on the device for 24 h so the app opens offline.
- **App state**: Zustand stores. The ones saved on the device use `persist` with an adapter (`src/lib/persistStorage.ts`) that writes **in the same format as before** for each `localStorage` key, so nothing already saved is lost:

  | Store | File | Key | Format |
  |---|---|---|---|
  | Theme | `src/theme/useTheme.ts` | `theme` | `light` / `dark` as text (System = no key); also read by the inline script in `index.html` |
  | Language | `src/i18n/locale.ts` | `locale` | `pt-BR` / `en-US` as text (Automatic = no key) |
  | Tracked events | `src/features/tracking/trackedEvents.ts` | `tracked-events` | JSON `{ [id]: snapshot }` |
  | Ignored words (/review) | `src/features/review/ignoredWords.ts` | `lisbon-social-dance:review-ignored` | JSON `string[]` |
  | Install prompt dismissed | `src/pwa/installPrompt.ts` | `install-prompt-dismissed` | timestamp as text |

  In memory only: event selection and hover (`eventFocusStore`), the user's location and the focused day shared between list and map (`focusedDayStore`).
- **In the URL**: genre filter (`?genres=`), feed start (`?date=`), map day (`?day=`) and open event (`/event/<slug>/`). `?install` is the install link: it shows the install banner right away.

## Running locally

Requirements: Node 22 and pnpm.

```bash
pnpm install
cp .env.example .env.local   # adjust the variables below
pnpm dev
```

### Environment variables (`.env.local`)

| Variable | Purpose |
|---|---|
| `VITE_USE_MOCK` | `true` (default) uses `src/mocks/events.json`, with dates shifted to around today; `false` uses the Google Calendar API. |
| `VITE_GOOGLE_API_KEY` | Google Calendar API key (required with `VITE_USE_MOCK=false`). Restrict it by *HTTP referrer* in Google Cloud: it is visible in the published JavaScript. |
| `VITE_MOCK_DELAY_MS` | Artificial mock delay, to see the skeletons. |
| `VITE_TEST_PAGES` | `true` shows the "Lab" link in the menu (local only, do not set it in the deploy). The `/lab` area, with the internal tools (such as `/lab/prices`, which lists the distinct event prices and how each one is translated), also exists on the published site for anyone with the link, with no link in the app and noindex. |
| `VITE_SWR_URL` | Folder with the SWR files (default: the `data` branch on `raw.githubusercontent.com`; `off` disables it). Ignored with the mock. |
| `VITE_GOATCOUNTER_CODE` | Site code on [GoatCounter](https://www.goatcounter.com) (cookieless analytics). Empty = off; always off in `pnpm dev`. |

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Development server (no service worker; use `PWA_DEV=true pnpm dev` to test the PWA). |
| `pnpm build` | Type check + production build + static event pages (`scripts/prerender.ts`). |
| `pnpm preview` | Serves the build locally. |
| `pnpm analyze` | Build with bundle analysis: generates and opens `bundle-stats.html` (see below). |
| `pnpm test` / `pnpm test:watch` | Tests (Vitest): domain and components (React Testing Library, in jsdom; helpers in `src/test/`). |
| `pnpm lint` | Lint (oxlint). |
| `pnpm format` / `pnpm format:check` | Formats the code (oxfmt: single quotes, no semicolons, 140 columns; Markdown is left out) / only checks, as in CI. |
| `pnpm knip` | Unused files, exports and dependencies (Knip). Runs in CI. |
| `pnpm events:swr [folder]` | Generates the SWR files (yesterday to 14 days ahead, 3 files of 5 days) in `.cache/swr` or the given folder. Runs in the **Update SWR** Action. |
| `pnpm events:cache` | Generates the events cache (`.cache/events.json`): the three calendars, from yesterday to 90 days ahead. If the API fails, it uses the one published on the site. Basis for `venues:check`, `promoters:update` and the prerender. |
| `pnpm venues:check [days] [--fix]` | Lists the venues of upcoming events (from the cache) without coordinates; with `--fix`, looks them up and writes them to `src/content/venues.json`. |
| `pnpm e2e` | End-to-end tests (Playwright, in `e2e/`): main flows on mobile and desktop, with the mock. Starts `pnpm dev` by itself; locally it uses the installed Chrome. Runs in CI before the build. |
| `pnpm a11y` | Only the accessibility part of `e2e` (axe-core, WCAG 2.1 AA + best practices) on the main screens, in both themes. |
| `pnpm screenshots [screens]` | Retakes the README screenshots with the mock (Friday 18:00): pt-BR in `docs/screenshots`, en-US in `docs/screenshots/en`. Starts its own Vite. |
| `pnpm install:image` | Redraws the image of the `/install` page (`src/assets/install`) from the app's screenshots. |
| `pnpm visual:diff` | Visual diff between two versions (`--old main --new local` by default; takes a branch, tag or commit): shoots the same screens on both, compares them pixel by pixel and writes a report with before, after and diff to `.cache/visual-diff/`. Options: `--only`, `--locale en-US`, `--fresh`, `--min-pixels`, `--no-open`. |
| `pnpm generate-pwa-assets` | Generates the PWA icons from `docs/assets/logo_new.png` (the old logos are kept as `*_legacy`). |
| `pnpm promoters:update` | Updates `src/content/promoters.json` from the events cache (also runs in the daily Action). |

### Analyzing the bundle

`pnpm analyze` runs `vite build` with [`rollup-plugin-visualizer`](https://github.com/btd/rollup-plugin-visualizer) (configured in `vite.config.ts`, enabled only with `ANALYZE=true`) and writes `bundle-stats.html` to the root — outside `dist/`, so it doesn't go to the deploy or the service worker cache; the file is in `.gitignore`. With `CI` set, it doesn't open the browser.

- The default is the **treemap**: each rectangle is a module, sized by its code in the bundle; hover to see the rendered, gzip and brotli sizes. The outer blocks are the chunks (`index` is what loads on startup; `EventsMap`, `EventDetails`, pages etc. are loaded on demand).
- Other views: `ANALYZE_TEMPLATE=sunburst pnpm analyze` (hierarchy), `network` (who imports whom — useful to find out why a dependency ended up in a chunk) or `flamegraph`.
- What to look for: large dependencies in the `index` chunk (they cost on first load), the same dependency in several chunks and test pages (`/lab`) pulling libraries into the main bundle.

> Why not the `vite-bundle-visualizer` CLI: it ships `rollup-plugin-visualizer` 5, which doesn't support Vite 8's Rolldown. Version 7 of the plugin does.

## Structure

```
src/
  api/         event source (Google Calendar API / mock), TanStack Query, route loader
  content/     venues.json, promoters.json, recurring-events.json (recurring events not set to repeat in Google Calendar), events-with-class.json (events with a class the description does not mention) and the Community links
  lib/         dates, safe localStorage and the Zustand persistence adapter
  domain/      DanceEvent model, genre and title parser, filter rules
  i18n/        language (detection, saved-choice store) and pt-BR / en-US strings
  theme/       theme store (light / dark / system)
  pwa/         install invitation and dismissed prompt
  features/
    events/    feed, card, details, selection (eventFocusStore), calendar (.ics / Google Calendar)
    dates/     day shortcuts, day strip, calendar, day navigation, focused day (focusedDayStore)
    genres/    filter panel and state
    map/       map (Leaflet)
    location/  user location, distance, geocoding, directions
    tracking/  events added to the calendar and change alerts
    review/    event text review (/review)
    weekShot/  export: day/week image and week text
  seo/         <head> per page, JSON-LD, static pages (prerender)
  analytics/   click tracking (data-track) and GoatCounter
  components/  layout (header, sidebar, bottom nav) and base components (Chip, Card, Button…)
  pages/       Dance (/ and /event/<slug>/), Explore (/map, mobile), Community (/community), About (/about), Install (/install), Schools (/schools, hidden)
    lab/       lab (/lab, unlinked): registry.ts generates routes and index; create/ (served at /new), review/ (served at /review), people/, data/, design/
scripts/       events-cache.ts, events-swr.ts, prerender.ts, venues-check.ts, promoters-update.ts (lib/: shared startup and cache)
e2e/           end-to-end and accessibility tests (Playwright)
docs/          screenshots, logo, prototypes and the technical docs (docs/technical/)
.github/       workflows: deploy, Update data (daily) and Update SWR (every 2 h)
```

## Analytics (click tracking)

Relevant clickable elements have `data-track="<area>.<action>"` and, when there is a value, `data-track-value` (day, event slug, genre, route, calendar id…). The names live in a typed catalog in `src/analytics/track.ts` (`TrackId`) and are applied with `{...track('event.open', event.slug)}`. The page of the click comes from `location.pathname` (the same `event.open` works in the list, on the map and in the pin popup).

- **GoatCounter** (`src/analytics/analytics.ts`): with `VITE_GOATCOUNTER_CODE`, counts page views (on every route change) and sends each tracked click as an `<id>/<value>` event (e.g. `filters.genre/Salsa`, `event.open/<slug>`), with the page as the title; `event.open` is also sent without the slug, for the total of opened events, via `onTrackedClick` — a single listener, delegated on `document`. Recurrence (`src/analytics/visits.ts`): once a day per device, `visit.new` or `visit.return` with the `visit.count/…` (days with a visit) and `visit.gap/…` (interval) buckets; `localStorage` keeps only the first and last dates and the total number of days, with no identifier. Off in `pnpm dev`.
- Another tool: swap the `send` of `connectTrackedClicks`. Tools that read attributes (GTM with an attribute trigger, PostHog autocapture, Plausible) can use `data-track` directly.
- To check in dev: open the app with `?track` in the URL; each tracked click shows up in the console as `[track] { id, value, path }`.
- Areas: `nav`, `dates`, `filters`, `event`, `export`, `map`, `location`, `community`, `settings`, `pwa`, `about`.

## Feature flags (tools for calendar maintainers)

Extra features, hidden from the public, sit behind flags in `localStorage` (key `ff:<name>`, value `"1"`), defined in `src/lib/featureFlags.ts`. On screen, anything coming from a flag has a dotted yellow background and a dashed border.

| Flag | What it shows |
| --- | --- |
| `editor` | In the header, the **Create event** link (the form at /new). In the event details, below "Open in maps": **Edit** (the form with the event), **Duplicate** (the form with a copy) and **Calendar** (the original event in Google Calendar). |
| `lab` | **Lab** in the menu (bottom bar on mobile, sidebar on desktop) on any page, not only inside /lab. |

| Switch in /lab | `ff:editor` in the details |
|---|---|
| ![Feature flags card in /lab with the ff:editor switch on](docs/screenshots/en/mobile-lab-flags.png) | ![Event details with the dotted yellow section and the Edit, Duplicate and Calendar buttons, below Open in maps](docs/screenshots/en/mobile-details-editor.png) |

They all start off, in dev and in production. To turn one on or off on this device:

- **In /lab**: one switch per flag, at the top of the page.
- **From the browser console** (replace `editor` with the flag name; it applies on the next render of whatever uses it, such as opening the details or changing page):

```js
// On
localStorage.setItem('ff:editor', '1')

// Off
localStorage.removeItem('ff:editor')
```

New flag: add the name and description to `FEATURE_FLAGS` (`src/lib/featureFlags.ts`), which already creates the switch in /lab, and use `isFeatureEnabled('<name>')` in the component (with `FEATURE_FLAG_SURFACE` for the yellow look).

## How styles are recognized

Event titles follow the `Tag • Name • Price` pattern (e.g. `SBK • Festa na Aerlis • 7€`).

- The **tag** goes through aliases (`SBK` → Salsa + Bachata + Kizomba, `WCS` → West Coast Swing, `Afro-Latinas` → Latinas + Afro…) and is matched against the genre list (`src/domain/genres.ts`).
- Genres mentioned in the **title or description** also count (e.g. "70% Bachata / 30% Salsa").
- **Groups** (Latinas, Afro, BR, American, Salão) are fallback tags: they only show up when none of their genres was mentioned, but the event counts under the filters of every genre in the group. In a compound tag such as "Afro-Latinas", each part is kept only if the content confirms it.
- Prefixes such as `(Cancelado)` or `[Postponed]` become a warning on the card and take the event off the map.

## Venues and coordinates

The `location` text of each event is the key in `src/content/venues.json`. Venues not yet in the file:

1. are looked up **in the browser** (Photon) the first time the map, the distance or the directions need them, and are saved on the device;
2. are written to the file by the daily **Update data** Action, which runs `venues:check --fix` (Nominatim + Photon, accepting only results from the same postal area) and publishes the site.

To fix a point, edit its coordinates in `venues.json`: the automatic lookup only adds new venues.

## SEO

- Fixed tags in `index.html` (read by search engines and social networks without JavaScript): title, description, canonical, `hreflang`, Open Graph and Twitter Card with `public/og-image.jpg`. Each upcoming event has its own sharing image, drawn at build time (`src/seo/ogCard.ts`, `scripts/og-images.ts`); on the fixed link of a series, without the date.
- Dynamic `<head>` per page (`src/seo/`): own title and description, canonical, `noindex` for 404 and non-existent events, and Schema.org JSON-LD (`ItemList` on the list, `DanceEvent` on the open event).
- At build time: `sitemap.xml`, `robots.txt` and a copy of `index.html` per fixed route (`map/`, `community/`, `about/`, `install/`), so `/about` answers 200 on GitHub Pages instead of falling into the 404.
- Static pages (SSG, `scripts/prerender.ts` after `vite build`): one per event at `event/<slug>/index.html` (from yesterday to 90 days ahead, the cache period), with title, description, canonical, Open Graph, JSON-LD, the event content in the HTML and the window of events the feed will open (the same as `eventsLoader`: today's, or the one starting on the event's day), so the details show up without a skeleton; the list (`index.html`) carries the upcoming events with links; `sitemap.xml` includes the future events, with `lastmod` = the event's last change in the calendar. In the browser, React replaces this content with the app. The deploy runs every day so the pages keep up with the calendar. Events come from the cache (`pnpm events:cache`); if the API fails, from the cache published in the previous deploy; with none, only the fixed pages are generated.
- Event slug: Lisbon day + title + short hash of the Google id (`src/domain/slug.ts`), always the same for the same event. Old links (`?event=<id>`) redirect to the new address.
- GitHub Pages limitations: no 301 redirects (a removed event gets `noindex` and points to the list).

## Deploy

GitHub Pages, through the `.github/workflows/deploy.yml` workflow on every push to `main` and every day through the **Update data** Action, so the event pages keep up with the calendar (lint and tests before the build).

In **Settings → Secrets and variables → Actions**:

| Name | Type | Value |
|---|---|---|
| `VITE_GOOGLE_API_KEY` | Secret | Google Calendar API key |
| `VITE_GOOGLE_API_KEY_SCRIPTS` | Secret | Key for the Actions scripts only (events cache in `daily.yml` and in the deploy): no domain restriction, Calendar API only. Doesn't go to the site. Without it, `VITE_GOOGLE_API_KEY` is used |
| `VITE_USE_MOCK` | Variable | `false` to use the API (without it, the site is published with the mock) |
| `VITE_GOATCOUNTER_CODE` | Variable | Site code on GoatCounter (optional) |

The `.github/workflows/daily.yml` workflow (**Update data**) runs every day at 05:00 UTC (or by hand): it generates the events cache, geocodes new venues and updates the promoters from it, commits only what changed and triggers the deploy. Every step gets both keys; the scripts use the scripts key when it exists and log which one they used (`scripts/lib/app.ts`).

### Events cache (fallback)

The build publishes the cache as `/events-cache.json` (~570 KB, 121 KB gzipped; outside the service worker precache). The app keeps fetching events from the Google Calendar API; if a calendar fails (quota, error, key), its events come from the cache, in the same window (`src/api/eventsCache.ts` and `mergeCalendarResults` in `src/api/googleCalendar.ts`). The cache covers yesterday to 90 days ahead, from the morning of the last deploy.

### SWR for the first window (every 2 hours)

The `.github/workflows/swr.yml` workflow (**Update SWR**) runs every 2 hours: `pnpm events:swr` fetches the three calendars from yesterday to 14 days ahead and writes 3 files of 5 days (`0.json`, `1.json`, `2.json`), published to the `data` branch (a single commit, replaced each time; no deploy). The app reads these files from `raw.githubusercontent.com` (`VITE_SWR_URL`; off with the mock) and puts the first window of the list into the query as soon as they arrive, if they are newer than what it already has (deploy HTML or what is saved on the device). The Google Calendar API is queried at the same time and replaces it when it answers (`src/api/swrEvents.ts`). If the API fails, the workflow doesn't publish and the previous file stays. Full plan in [`SWR.md`](SWR.md).

The prerender also embeds the events of the first window (14 days) in `index.html`, in a `<script type="application/json" id="initial-events">`: the app draws the cards without waiting for the API and queries it right after (`src/api/initialEvents.ts`).

Diagrams of the cache layers, workflows and keys: [`docs/technical/`](docs/technical/README.md).

What still has to be done or checked by hand (keys, settings, checks) is in [`TODO.md`](TODO.md).

## Technical documentation

In [`docs/technical/`](docs/technical/README.md), with diagrams: architecture, event data, cache and SWR, build and SEO, CI/CD and keys, PWA and offline, analytics and privacy. Performance in [`LIGHTHOUSE.md`](LIGHTHOUSE.md) and the SWR plan in [`SWR.md`](SWR.md). These documents are in Portuguese.

## Planning

The implementation plan, the decisions and the history of each step are in [`PLAN.md`](PLAN.md) (in Portuguese).
