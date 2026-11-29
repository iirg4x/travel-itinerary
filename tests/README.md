# Model regression checks

Run with Node.js 20 or later. These scripts use Node built-ins only; no package installation, running server or browser is required.

From the repository root:

```bash
node tests/data-compatibility.cjs
node tests/itinerary-model.cjs
node tests/map-view.cjs
node tests/trip-editor.cjs
node tests/focus-restoration.cjs
node tests/trip-grouping.cjs
node tests/spending-model.cjs
node tests/spending-breakdown.cjs
node tests/converter-model.cjs
node tests/day-sharing.cjs
node tests/tickets-model.cjs
node tests/ticket-transfer.cjs
node tests/essentials-model.cjs
node tests/trip-library.cjs
node tests/overlay-scroll.cjs
node tests/tab-navigation.cjs
node tests/pwa-model-tests.cjs
```

Each script resolves the repository relative to its own location, so it also works when invoked by an absolute path from another working directory. A failed check exits with a nonzero status. Results are printed to the console; the tests do not write report files or modify application files.

| Script | Coverage |
| --- | --- |
| `itinerary-model.cjs` | Contiguous area/subarea grouping, unchanged stop occurrences, duplicate subtitle suppression, trusted coordinate/directions validation and legacy fallback |
| `map-view.cjs` | Ordered mapped/unmapped occurrences, valid coordinates, safe links, deep links and stale async map mounts |
| `trip-editor.cjs` | Add/edit/reorder/move, metadata and visit preservation, exact day dates, atomic storage failures and export/backup round trips |
| `focus-restoration.cjs` | Id-less controls, icon/keyboard focus, stable occurrence restoration, sheet focus ownership, edit-mode fades and row/heading movement |
| `trip-grouping.cjs` | Contiguous bulk grouping, explicit clearing, unchanged stop/state data, invalid ranges, atomic failures and export/backup round trips |
| `data-compatibility.cjs` | Existing storage, trip-only export, full backup/restore, import validation, stable IDs, stop metadata, day/checklist changes, routing, FX states and storage failures |
| `spending-model.cjs` | Original amounts and AED totals, saved-rate labels, date grouping, missing conversions, record immutability and escaped expense notes |
| `spending-breakdown.cjs` | Exact minor-unit totals, category shares, currency precision, missing rates, negative/zero totals, trip/month periods, search/filter boundaries and immutable records |
| `converter-model.cjs` | Shared-rate conversion, remembered pairs, parsing, provenance, missing/offline rates, no expense writes and view cleanup |
| `day-sharing.cjs` | Whitelisted snapshot, private-field exclusion, safe coordinate URL rebuilding and explicit share/copy/save behavior |
| `tickets-model.cjs` | File type/size/integrity validation, private backup envelopes and ticket metadata boundaries |
| `ticket-transfer.cjs` | Async backup publication/activation, confirmation/cancel, validation limits and failure retries |
| `essentials-model.cjs` | Existing trip data, shared day, preparation keys and rollback, aliases and empty state |
| `trip-library.cjs` | Bare/root landing, preserved deep links, saved-day resume, metadata and full-page return |
| `overlay-scroll.cjs` | Token-owned modal scroll lock, nested/replaced/exiting overlays, native inner scroll, exact restoration and tab inertness |
| `tab-navigation.cjs` | Five destinations, shared day, direction, dirty-sheet admission, Spending reselection, converter state and redundant Map taps |
| `pwa-model-tests.cjs` | Complete shell installation, missing/corrupt assets, cache failures, cached navigation, online-only tiles, guarded updates and editor-safe reload behavior |

The scripts execute application JavaScript with isolated in-memory storage, mock network responses and small DOM/service-worker stubs. They do not access a browser profile or the user's saved trips.

## Synthetic fixture

`fixtures/full-backup-acceptance-fixture.json` contains two fictional trips, Bellora and Orven, with fictional stops, dates, expenses and checklist progress. It also includes active trip/day selections, converter choices, theme and saved fixture exchange rates.

This fixture describes raw test storage. It is not a full-backup export or a whole-trip import file. Test exchange rates are deliberate fixed values, not current financial data. Keep real trip exports and device data out of this directory.

## What these checks do not establish

Passing model checks does not verify rendered layouts, touch/focus behavior, the native Files picker, browser print/PDF controls, actual service-worker lifecycle behavior or iPhone Home Screen storage. Browser and target-device checks remain separate requirements, including an existing installation update and full backup/restore into a fresh installation.

## Release checks

From the repository root with Node.js 22 or later:

```bash
npm ci
# After changing app assets or service-worker logic:
node scripts/release.cjs --write
npm test
node scripts/release.cjs --build dist
npx playwright install chromium webkit
npm run test:browser
```

For an additional build, use a new output directory (and set `PAGES_ARTIFACT` before running browser smoke) or remove the previous generated `dist` directory. The generated manifest must be committed with the app changes. The Pages workflow builds and tests the allowlisted artifact on pull requests, pushes to main and manual runs. Only a successful main-branch build can deploy. On GitHub, set the **Release checks** job as a required status check in the main-branch ruleset if protection is enabled; the workflow itself cannot set repository protection.

Browser smoke uses synthetic trip data and checks the built artifact from a scoped HTTP origin. It covers the library, saved day, five tabs, expense drawer, and a network-disabled Chromium reload. It cannot establish native iPhone keyboard, Files, VoiceOver, or Home Screen behavior. Before publishing changes to those surfaces, also run the installed-iPhone checklist: update over the previous release with a draft open; confirm update deferral and preserved data; reopen the expense drawer with the keyboard closed and open; verify background scrolling stays locked, focus returns on dismiss, and the tab bar never appears over the drawer. Test a cold launch in Airplane Mode, then resume online.
