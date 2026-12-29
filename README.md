# Atlas Expense Tracker

A zero-cost, offline-first personal expense and budget tracker. Pure frontend
SPA (React + TypeScript + Vite) — no backend, no accounts, no subscriptions.
All data lives in your browser's IndexedDB.

## Running it

```sh
npm install
npm run build
npm run preview
```

Open the URL `npm run preview` prints (typically `http://localhost:4173`).

### Why not just double-click `dist/index.html`?

Offline support is implemented with a service worker, and **service workers
only register on a secure context** — `https://` or `http://localhost`.
Opening the built file directly via `file://` will load the page, but the
service worker will not register, so there is no offline caching and no
"ready to work offline" banner.

Two zero-cost ways to get a supported serving context:

1. **Local use**: `npm run build && npm run preview` serves the production
   build on `http://localhost`, which is a secure context.
2. **Access from other devices**: deploy the contents of `dist/` to a free
   static host with HTTPS, e.g. GitHub Pages.

Either way, the app makes no runtime network calls of its own — both options
are static-file hosting only, nothing more.

### Development

```sh
npm run dev
```

The service worker is intentionally disabled in dev mode (`devOptions.enabled:
false`) — it only builds and registers for a production build, so there is
always a real, verifiable precache to test against rather than a dev-mode
stand-in.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Vite dev server (no service worker) |
| `npm run build` | Typecheck + production build (generates the service worker) |
| `npm run preview` | Serve the production build locally |
| `npm run test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run typecheck` | Typecheck only, no emit |

## Design notes / documented policies

- **Currency is display-only.** Amounts are always stored as integers on a
  fixed 2-decimal scale ("cents"), regardless of which currency is selected.
  Changing the currency in Settings only changes how amounts are *formatted*
  (symbol, decimal rules) — it can never alter a stored value.
- **Budgets recur monthly.** Each category has a single `monthlyBudget` that
  applies every month; budgets do not vary month to month. A category with no
  budget set is never flagged as over-budget.
- **Restore is replace-only.** Importing a JSON backup fully replaces all
  current data (expenses, categories, settings) after the entire file is
  validated — not merged with what's already there. This cannot be undone,
  which the Restore UI states explicitly before it proceeds.
- **Back up regularly — this is the only copy of your data.** All data lives
  in this browser's IndexedDB for this origin. Browsers can evict that
  storage under disk pressure (especially in private/incognito windows, or if
  you haven't interacted with the site recently), and clearing site data or
  browser history deletes it outright. There is no server copy. Export a JSON
  backup (Settings → Backup & restore) periodically and before clearing
  browser data, switching browsers/devices, or reinstalling.
- **Dates** are stored as plain `YYYY-MM-DD` with no time or timezone
  component. Any valid calendar date is accepted, including future dates
  (e.g. for planned/recurring expenses).

## Manual offline verification

Automated tests cover validation, storage, budgeting math, filtering, and
import/export logic. The one thing that can't be meaningfully automated is a
real browser actually going offline after a genuine service worker install.
Run this checklist after any change to `vite.config.ts`'s PWA block, `src/offline/`,
or before considering a release done:

1. `npm run build` — should succeed and emit `dist/sw.js` and
   `dist/manifest.webmanifest`.
2. `npm run preview` — note the printed `http://localhost:PORT` URL.
3. Open that URL in a real browser. In DevTools → Application → Service
   Workers, confirm the worker shows as **activated and running**.
4. Wait for the in-app **"This app is ready to work offline"** banner before
   continuing — it only appears once precaching has genuinely finished.
5. In DevTools → Network, switch throttling to **Offline** (or check
   "Offline" under Application → Service Workers).
6. Reload the page. Confirm: the app shell loads (no browser offline error
   page), previously entered expenses/categories still render, and adding a
   new expense while offline succeeds and persists.
7. Turn throttling back online and reload once more — no errors, no
   duplicated or lost data.
8. If deploying to GitHub Pages (or another host), repeat steps 1–7 against
   that deployed URL, since its base path differs from `localhost`.
