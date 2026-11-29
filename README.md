# Travel Itinerary

A self-hosted travel companion with five trip tabs: **Trip**, **Map**, **Spending**, **Converter** and **Essentials**. Import an itinerary, follow the day's stops, mark places visited, and keep a local expense log. It is a static, installable PWA with no build step, account, application backend or cloud sync.

## Using the app

- **Trip:** choose a day, read stops under main-area and optional subarea headings, open directions, and mark or unmark a visit. **Map** shows the selected day; **Edit** provides stop editing and **Group stops** for assigning several adjacent stops together. Stop details can include opening hours, parking, entry fees, duration, notes and booking links.
- **Map:** open the selected day from its own tab; switch to the whole trip when useful. Trip and Map keep the same selected day. Saved stops remain available in the labelled offline schematic and ordered list.
- **Essentials:** its own tab groups selected-day information and saved tickets, accommodation, bookings, trip notes and the existing preparation checklist. Trip/data utilities and appearance remain available without duplicating the stored records.
- **Spending:** starts on the selected itinerary day, with adjacent-day arrows and matching totals, categories and Activity. **Whole trip** remains a secondary period for all expenses, including prepaid, undated and out-of-range entries. New expenses start on the selected day; existing expense dates are unchanged. Original currencies remain visible alongside converted totals.
- **Converter:** the original full calculator returns with a centered result and equation, editable amount, native currency pickers, swap, numeric keypad, backspace, quick amounts and Clear. The keypad sits in the lower portrait thumb area; short screens and enlarged text scroll instead of clipping. It uses the same rate table as Spending, remembers the pair and never creates an expense. The app shows the oldest quote contributing to a conversion and distinguishes fresh, saved, estimated and missing rates.
- **Share a day:** open **Day information → Share this day**. Review the snapshot, then Share, Copy or Save. It contains only stop names, valid times and rebuilt coordinate-only map links; notes, bookings, expenses and other hidden fields are excluded. The full itinerary JSON export is separate and can contain private plan information.
- **Spending report:** open Spending options, then **Export spending report**. The report uses the browser's print/save-as-PDF flow and includes a return control.
- **Appearance:** light and dark modes follow the saved choice, initially using the device preference.

Tap a bottom tab or swipe horizontally on the bottom bar to move to a neighboring tab. Content slides in the corresponding direction; a short canceled swipe returns to the current view. Swiping the map or page keeps its normal behavior. Reduced Motion switches views immediately. Tap Spending again to leave Activity, filters or options and return to its overview. Unsaved expense changes require confirmation before leaving. Modal drawers slide the tab bar out of reach and lock the background through their exit animation; their own content stays scrollable. The bar returns only after the modal has left, and remains inert until its entrance finishes. Route and Activity windows use directional slides; stationary backdrop and currency-result changes use opacity only. Root and inner-scroller overscroll are contained where supported, without intercepting map/pinch/tab gestures or changing history. Safari and iOS can reserve browser/system gestures that a PWA cannot disable reliably.

The interface is currently English. Arabic translations and RTL layout are not implemented.

## First launch and itinerary import

A normal launch opens the dedicated **Your trips** page, even when a last trip is stored. Select a trip to resume its saved day; the title return control goes back to Your trips. Explicit trip/day deep links remain direct. Choose **Choose from Files** to select a `.json` itinerary through the device's file picker, or use **Paste itinerary JSON**. On iPhone, the file control opens the Files picker. The app does not generate itineraries through an embedded AI service.

Use [AI_JSON_GUIDE.md](./AI_JSON_GUIDE.md) for the supported schema and a prompt you can provide to an AI of your choice. The guide's places, dates and bookings are fictional examples. Keep the itinerary as one downloadable JSON file.

The existing import and editing paths remain distinct:

| Task | Where to go |
| --- | --- |
| Import a whole trip from a file | **Your trips** → **Import itinerary** / **Choose from Files** |
| Paste a whole trip | **Paste itinerary JSON**, or the import sheet's text area |
| Edit the current trip's JSON | **Essentials** → **Trip & data** → **Edit trip / JSON** |
| Paste or edit one day only | Select the day → **Essentials** → **Day information & checklist** → **Paste or edit this day's JSON** |

A single-day paste is a day object, not a complete trip or backup. Existing hash links to trips, days, maps, spending, currency and prep remain supported; the Trip tab is the main itinerary view.

Existing untagged trips can show source-supported place headings without reimporting or rewriting their data. Explicit area/subarea fields take precedence; limited recognized regional aliases and shared named places supply conservative fallbacks. Unknown or ambiguous locations stay unresolved. The app does not geocode stops or invent coordinates.

To correct a day in place, choose **Edit → Group stops**, select **From** and **Through**, and name the main area. An optional subarea applies to the same range; leaving it blank preserves existing subareas. **Remove grouping** clears the selected range’s grouping and prevents automatic fallback there. These changes preserve stop order, dates, IDs, links, visits, expenses and checklist progress, and are included in itinerary exports and full backups.

## Optional travel estimates

At a change of main area, an explicit incoming travel time appears as an estimate. In **Edit stop → Place, travel & notes**, enter the minutes for the leg from the preceding stop. This is separate from time spent visiting the place. The app does not request or invent routing times.

A Leave by time appears only when the destination has an exact clock and valid date, and the relevant day/stop time zones are supplied. Ambiguous daylight-saving times or missing zones leave only the duration. Reordering a leg away from its original preceding stop makes the estimate inapplicable until explicitly updated. No itinerary order or content is changed automatically.

## Tickets and vouchers on this device

Open a stop's details and use **Add ticket** to choose a PDF, PNG, JPEG or WebP file from Files. A paperclip on that stop opens its saved file directly; multiple files open the stop's ticket list. These files are local to this app installation, with no upload or server.

Limits are **10 MiB per file, 50 MiB total and 500 files**. File type, size and integrity are checked. Images open inside the app; PDFs use the browser's native reader, with an explicit Open PDF/Save file fallback. Native file and reader behavior varies by device. If the browser cannot display a file, the Save file action remains available.

**Saved tickets** in the trip-name switcher lists all files. If a stop, day or trip is deleted, its files remain there as **Unlinked ticket** until you save or explicitly delete them. The same utility remains on the empty trip shelf when files exist. Reordering/moving a stop keeps its ticket association.

Tickets and their references never enter itinerary JSON or **Share this day**. Private **Back up all data** files (version 2) include exact ticket bytes, including unlinked files. Restore still accepts older version 1 backups, but it explicitly shows that they contain no tickets before confirmation. A restore replaces existing tickets along with the other saved data. Export a full backup first if you need the current files; individual tickets can also be saved and reattached through Files.

## Itinerary export versus full backup

These files serve different purposes:

| File | Includes | Use it for |
| --- | --- | --- |
| **Export itinerary JSON** | One trip's itinerary, stop metadata, accommodation, booking links and checklist definitions | Sharing or editing an itinerary; importing it as a trip |
| **Back up all data** | All saved trips, expenses, visited status, daily and prep checklist progress, active trip/day, navigation state, appearance, converter choices, saved FX data and local ticket files | Moving or recovering the app's complete local state |

**An itinerary export does not include expenses or saved checklist/visit progress.** Use **Back up all data** from **Your trips → Options** or **Essentials → Trip & data** before moving to another browser, device, app installation or origin.

To recover a full backup, choose **Restore a backup**, select the backup file and confirm **Restore backup**. The app validates the backup before applying it. **Restore replaces this app's saved data in the current browser/app context**; export a backup first if you want to keep that state. A full backup belongs in Restore, not in itinerary import.

## Run locally

```bash
git clone https://github.com/iirg4x/travel-itinerary.git
cd travel-itinerary
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://localhost:8000/index.html`. Use a local HTTP server for testing rather than opening the HTML file directly; service workers need a supported secure context such as localhost or an HTTPS deployment. No package install or build command is required.

## Install on iPhone

1. Open your deployment's HTTPS URL in Safari.
2. Use **Share → Add to Home Screen** and launch the installed app.
3. Import your itinerary through **Choose from Files**, or restore a full backup inside the installed app.

Keep a full backup when moving between Safari and a Home Screen installation. Do not rely on one browser/app context inheriting another's saved data. For an existing installation, confirm its actual URL before changing the deployment or origin.

Other browsers may offer their own install action. Installation and print/download controls depend on the browser and operating system.

## Local storage and offline use

Itineraries and progress are stored in `localStorage` in the current browser/app context. Ticket binary data is stored separately in IndexedDB; a local generation pointer makes full restores publish only after all files have been staged. Existing storage names and trip IDs remain compatible:

| Data | Storage keys |
| --- | --- |
| Trips and app selections | `trips_v1`, `active_trip`, `last_route`, `theme` |
| Expenses and checklists | `expenses_<id>`, `prep_<id>_<item>`, `chk_<id>_<dayIndex>` |
| Last day and converter choices | `lastday_<id>`, `conv_from_<id>`, `conv_to_<id>` |
| FX and visited stops | `fx_cache`, `visited_<id>` |
| Active ticket-file generation | `tickets_generation_v1` (private local pointer, recreated on restore) |

After the complete app shell has been cached, itinerary viewing, local editing, visited controls and expense entry can work offline. Currency conversion uses saved rates or built-in estimates when fresh rates are unavailable. Converted totals can change when rates refresh; original expense amounts and currencies are retained.

**Road map tiles and external directions/booking destinations require internet.** An isolated tile error does not replace the online map; the schematic stays available when no tiles can load. Offline or when the provider is unavailable, Map shows a labeled coordinate schematic using saved coordinates and an ordered stop list, including locations and parking. It is not road routing; stops without coordinates remain in the list. No tiles are prefetched or downloaded for offline use. Clearing site/app data removes local records and ticket files; browser storage can also be evicted. Exported full backups are separate files you can keep. A private full-backup file must be at most 96 MiB to open through the app’s Files restore flow.

## Privacy and external requests

There is no account, application backend or automatic trip-data sync. The app keeps saved trip data locally. Import and export use files on the device; an exported itinerary or backup contains the information included in that file.

Network use includes:

- Your hosting origin for the HTML, JavaScript, styles, icons, guide.
- `open.er-api.com` for exchange rates.
- `tile.openstreetmap.org` for map tiles. Leaflet 1.9.4 is served with the app, not from a third-party CDN.
- External map or booking destinations when you open their links.

Opening maps or directions shares the selected area or place with the corresponding provider.

The service worker retains a legacy live-data allowlist; that does not mean weather or another FX provider is implemented. There is no weather feature in the current app. Do not add real personal trip records, exports or backups to the repository or preview fixtures.

## Source layout

```text
index.html                 Static application shell
assets/legacy.js           Existing models, routes and supporting editor/tool views
assets/legacy.css          Supporting view and editor styles
assets/data.js             Compatible import, backup/restore and data helpers
assets/companion.js        Trip, import and five-tab navigation
assets/companion.css       Companion layout and visual styles
assets/essentials.js       Trip information and existing checklist/data utilities
assets/trip-library.js     Dedicated Your trips landing page and launch policy
assets/overlay-scroll.js   Modal background lock and exact scroll restoration
assets/tab-navigation.js  Directional tab transitions and bar-only gestures
assets/tab-navigation.css Five-tab bar and transition layers
assets/spending.js         Expense log, entry/editing and currency display
assets/spending.css        Spending screen and expense sheet styles
assets/currency-converter.js Shared-rate Converter tab
assets/day-sharing.js      Safe day-share projection and explicit preview/actions
assets/tickets.js          Private IndexedDB ticket storage and backup staging
assets/ticket-ui.js        Local file picker, viewers and saved-ticket controls
assets/ticket-transfer.js  Version 2 private full-backup UI
assets/boot.js             Application startup
assets/register.js         Service-worker registration and update interaction
manifest.json              Installable PWA metadata
service-worker.js          Versioned offline shell and runtime caching
icons/                     App icons
AI_JSON_GUIDE.md            Itinerary schema and fictional JSON examples
.github/workflows/pages.yml Existing GitHub Pages deployment workflow
```

The app uses plain HTML, CSS and JavaScript with a web app manifest and service worker. The locally served Leaflet library is loaded only for the map. Its bundled license is under `assets/vendor/leaflet`. The document enforces a content security policy on GitHub Pages, allowing only app scripts, the two documented data providers, and the local resources used by the UI. There is no framework.

For reproducible model checks and their verification limits, see [tests/README.md](./tests/README.md). Node.js is needed for these checks, not for running the app.

## Updates and deployment

The included GitHub Pages workflow publishes the repository root on a push to `main` or a manual workflow run. Keep development and review artifacts outside the deployed root, and deploy only reviewed changes. The workflow's Pages URL does not establish the URL of an already installed app.

When a shell asset changes, keep `SHELL_ASSETS` in `service-worker.js` complete and run `node scripts/release.cjs --write`. This regenerates the cache identity and hashes. The worker verifies release bytes before caching and again before activation, so a missing or mixed asset cannot promote an incomplete shell. Use the update control to apply a downloaded release; it defers the request while an editor is open. Closing all app windows also allows a waiting worker to activate. The first upgrade from the older v69 worker may require closing all app windows before the new worker can activate.

Before a release, verify full backup/restore, existing IDs and deep links, file and paste imports, offline launch/editing, and updating with an unsaved form. Check the actual target iPhone Home Screen installation as well as desktop browsers. Preserve a rollback revision and the matching asset set.

## License

MIT — see [LICENSE](./LICENSE).

## Code ownership

The app uses native JavaScript modules. `assets/boot.js` is the only runtime entry in HTML; `initial-state.js` applies the saved theme before paint. No framework or bundler is needed. New runtime modules belong in the offline asset list and must not introduce an import cycle.

| Change | Start here |
| --- | --- |
| Route names, app startup, or how features connect | `assets/app.js`, `assets/router.js`, `assets/navigation-policy.js` |
| Tab slides or gesture behavior | `assets/navigation-motion.js`, `assets/tab-navigation.js`, `assets/motion.js` |
| Modal focus, scroll lock, keyboard or safe areas | `assets/sheet-dialog.js`, `assets/overlay-scroll.js` |
| Trip persistence and cross-window writes | `assets/trip-store.js`, `assets/storage-repository.js` |
| JSON import, day replacement, and backup validation | `assets/data.js`, `assets/backup-schema.js`; ticket-aware transfer is in `assets/ticket-transfer.js` |
| Map, exchange rates, spending, or itinerary editing | `assets/map-view.js`, `assets/exchange-rates.js`, `assets/spending.js`, `assets/trip-editor.js` |
| Published assets and deployment | `scripts/release.cjs`, `service-worker.js`, `.github/workflows/pages.yml` |

Feature files export their functions and views. `App` delegates to those exports directly rather than overriding methods when a script loads. New trip writes go through the storage repository. After editing a runtime asset, run `node scripts/release.cjs --write` and `npm test`. The architecture test walks the actual module graph and checks offline coverage; the browser smoke test runs the same artifact that Pages publishes.
