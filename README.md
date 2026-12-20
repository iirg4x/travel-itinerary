# Travel Itinerary

A self-hosted travel companion with four tabs for **Trip**, **Map**, **Spending** and **Converter**. Import an itinerary, follow the day's stops, mark places visited, and keep an expense log. This installable web app works locally without an account. Authorized users can turn on private Firebase sync across devices.

## Try an example

Open **Your Trips → Import → Open Japan example** for a seven-day editable sample. This reopens the current version if you've added it. The updated sample includes pinned hotel check-ins and returns; it is offered as a separate copy if you have the original. The plan uses Tokyo as a base for the Lake Kawaguchiko day trip, then continues to Kyoto and Osaka. Follow the timeline to see area and subarea headings, map pins, transfer estimates, and room for rest. Dates and times are illustrative; no reservations or expenses are included.

[Download the example itinerary JSON](assets/examples/japan-example.json) to import manually. Route references: [JNTO on the Fuji Five Lakes](https://www.japan.travel/en/itineraries/fuji-five-lakes-itinerary/), [JR Central on Tokyo–Kyoto rail](https://global.jr-central.co.jp/en/onlinebooking/contents/hello_kyoto/), [JNTO on Kansai](https://www.japan.travel/en/in/itineraries/kansai-new/) and [Kansai Airport access](https://www.kansai-airport.or.jp/en/access/faq).

## Using the app

- **Trip:** choose a day (the selected date centers in the strip; swipe across the Trip page to change days; the old day disappears immediately and only the new day fades in downward as the date colors ease), read stops under main-area and optional subarea headings, tap a stop to open Google Maps, and mark or unmark a visit. **Map** shows the selected day; **Edit** provides stop editing and **Group stops** for assigning several adjacent stops together.
- **Map:** shows the selected day and keeps the same date as Trip. Stops with known locations appear as pins. Selecting a pin or swiping the stop card centers it at neighborhood scale; the recenter button shows the full day route. The activity card includes unpinned stops without moving the camera. Day changes update immediately. The bundled geographic overview works without street tiles.
- **Spending:** starts on the selected itinerary day. Tap the date strip beside Add and Export or swipe across the overview to change periods without a fade or curtain. The selected date stays centered in the strip, including at either end of the trip. **All Days** stays beside the strip and includes prepaid, undated and out-of-range expenses. Spending totals, Expenses and Converter use the same regional currency picker; choosing a display currency does not change the saved budget. New expenses start on the selected day; existing expense dates are unchanged. Original currencies remain available in expense details.
- **Converter:** tap either amount to edit it; the other updates using the selected currencies. Each card opens the shared regional currency picker, and the borderless keypad includes backspace and Clear for the active amount. The keypad sits in the lower portrait thumb area; short screens and enlarged text scroll instead of clipping. It uses the same rate table as Spending, remembers the pair and never creates an expense. The output shows whether a rate is live, saved or a built-in estimate, with the quote age when known. Unavailable conversions show an inline error.
- **Share a day:** open **Day information → Share this day**. Review the snapshot, then Share, Copy or Save. It contains only stop names, valid times and rebuilt coordinate-only map links; notes, bookings, expenses and other hidden fields are excluded. The full itinerary JSON export is separate and can contain private plan information.
- **Spending report:** tap the export icon next to **Add expense**. The whole-trip report uses the saved home currency and the browser's print/save-as-PDF flow.
- **Trip preparation and data** are under the ellipsis in the Trip header. If the plan includes preparation tasks, the menu shows how many remain. **Trip summary** appears when the trip has a budget, hotels or advance bookings. Appearance is under **Your Trips → App settings**. Full backup remains on the Your Trips action bar.

Trip, Map and Spending use flat date tiles with matching sizes. On phones, Trip and Map use a full-width slider that fades only at the screen edges. Dragging previews the center date with a quick color fade while the page stays unchanged; release applies that date once. The slider moves horizontally only and follows the latest touch position on each browser frame. App transitions use browser-driven animations without a fixed FPS; the browser and device control the available cadence. Tap a bottom tab or swipe horizontally on the bottom bar to move to a neighboring tab. Content slides in the corresponding direction; a short canceled swipe returns to the current view. Swiping the map or page keeps its normal behavior. Reduced Motion switches views immediately. Tap Spending again to leave Expenses or its filters and return to its overview. Unsaved expense changes require confirmation before leaving. Modal drawers slide the tab bar out of reach and lock the background through their exit animation; only the inner drawer content scrolls. The close button, backdrop tap and downward dismissal all share the same slide. Drag the handle to move the drawer with your finger; release a short drag to settle back, or pull down farther to close. The bar returns only after the modal has left, and remains inert until its entrance finishes. Route and Activity windows use directional slides; stationary backdrop and currency-result changes use opacity only. Root and inner-scroller overscroll are contained where supported, without changing history. Pinch to zoom the page. While magnified, drag to pan. The map canvas handles its own zoom. Editable fields keep native text controls. iOS system gestures and browser accessibility controls remain outside the app’s control.

The interface is currently English. Arabic translations and RTL layout are not implemented.

## Private sync across phones

Open **Your Trips → App settings → Sync across phones**. On the first phone, create the sync account with the email authorized by the project owner, verify the email, then turn on sync. Wait for **Synced** before signing in and turning on sync on the second phone. If both phones already hold data, make a normal **Back up all data** export on each first. Offline edits stay on the device and sync when it reconnects. The app syncs itineraries, expenses and stop completion; it does not sync device preferences, checklist progress, legacy attachments or full backups.

If a trip conflicts, compare the two versions and choose **This device** or **Cloud** for each affected trip. The selected version replaces that trip’s plan, expenses and stop progress on both devices. Selecting a deleted version removes the trip. Use **Cancel** to keep both copies unchanged while you review them.

Use **Download device copy** and **Download cloud copy**, then check both files before applying your choices. Each is a separate recovery backup of the synced records. Open either through **Import → Restore a backup** in a separate browser profile where sync has never been enabled. Restore is blocked on previously synced installations, even after signing out, so an older file cannot delete newer cloud trips. Make a normal full backup separately to preserve local checklists, device settings and legacy files.

Deployment uses the Firebase web app configuration in `assets/trip-sync-transport.js` and the rules in `firestore.rules`. Enable Email/Password in the Firebase project and create one administrator-only `syncOwners/{verifiedEmail}` document for each approved account. Never make that collection client-readable or client-writable. Users can only access their own UID path and must verify their email before syncing. The test suite uses synthetic data and a mock transport; it does not sign in to the production project.

## First launch and itinerary import

A normal launch opens the dedicated **Your Trips** page, even when a last trip is stored. Select a trip to resume its saved day; the title return control goes back to Your Trips. Only the Trip tab shows the trip title and date banner. Explicit trip/day deep links remain direct. The cover illustrations are bundled, decorative, and never create itineraries. Tap **Import → Choose from Files** to select a `.json` itinerary through the device's file picker, or use **Paste itinerary JSON**. On iPhone, the file control opens the Files picker. The app does not generate itineraries through an embedded AI service.

Use [AI_JSON_GUIDE.md](./AI_JSON_GUIDE.md) for the supported schema and a prompt you can provide to an AI of your choice. The guide's places, dates and bookings are fictional examples. Keep the itinerary as one downloadable JSON file.

The existing import and editing paths remain distinct:

| Task | Where to go |
| --- | --- |
| Import a whole trip from a file | **Your Trips → Import → Choose from Files** |
| Paste a whole trip | **Paste itinerary JSON**, or the import sheet's text area |
| Edit the current trip's JSON | **Trip → ⋯ → Edit JSON** |
| Paste or edit one day only | Select the day → tap **Day N of M** in **Trip** → **Paste or edit this day's JSON** |

A single-day paste is a day object, not a complete trip or backup. Existing hash links to trips, days, maps, spending, currency and prep remain supported; the Trip tab is the main itinerary view.

The Map tab shows one day at a time. Pins sharing the same saved coordinates are grouped; tapping a grouped pin again cycles through its activities. Swipe left or right on the stop card to move between activities, including stops without coordinates. Tap the card to open the current stop in Google Maps. The dashed line shows stop order, not a road route. When a day includes a saved navigation route, open it from **Day information**. When detailed tiles are unavailable, the bundled Natural Earth overview still shows land, lakes and major towns, along with the same pins and activity controls. The overview is not for turn-by-turn navigation. If the overview cannot load either, the pins-only schematic remains available.

Existing untagged trips can show source-supported place headings without reimporting or rewriting their data. Explicit area/subarea fields take precedence; limited recognized regional aliases and shared named places supply conservative fallbacks. Unknown or ambiguous locations stay unresolved. The app does not upload itinerary names for geocoding or invent coordinates. The Map tab accepts saved numeric coordinates, explicit coordinates in supported map links, and a small local index of recognized Swiss place names (© [swisstopo](https://www.swisstopo.admin.ch/en/landscape-model-swissnames3d)). It does not write inferred pins into trip data. Unknown or ambiguous stops can be pinned in Edit stop → Place, travel & notes → Map coordinates (latitude, longitude).

To correct a day in place, choose **Edit → Group stops**, select **From** and **Through**, and name the main area. An optional subarea applies to the same range; leaving it blank preserves existing subareas. **Remove grouping** clears the selected range’s grouping and prevents automatic fallback there. These changes preserve stop order, dates, IDs, links, visits, expenses and checklist progress, and are included in itinerary exports and full backups.

## Optional travel estimates

At a change of main area, an explicit incoming travel time appears as an estimate. In **Edit stop → Place, travel & notes**, enter the minutes for the leg from the preceding stop. This is separate from time spent visiting the place. The app does not request or invent routing times.

A Leave by time appears only when the destination has an exact clock and valid date, and the relevant day/stop time zones are supplied. Ambiguous daylight-saving times or missing zones leave only the duration. Reordering a leg away from its original preceding stop makes the estimate inapplicable until explicitly updated. No itinerary order or content is changed automatically.

## Itinerary export versus full backup

These files serve different purposes:

| File | Includes | Use it for |
| --- | --- | --- |
| **Export itinerary JSON** | One trip's itinerary, stop metadata, accommodation, booking links and checklist definitions | Sharing or editing an itinerary; importing it as a trip |
| **Back up all data** | All saved trips, expenses, visited status, daily and prep checklist progress, active trip/day, navigation state, appearance, converter choices, saved FX data and local files from older releases | Moving or recovering the app's complete local state |

**An itinerary export does not include expenses or saved checklist/visit progress.** Use **Back up all data** from **Your Trips** before moving to another browser, device, app installation or origin.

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

Itineraries and progress are stored in `localStorage` in the current browser/app context. Binary files from older releases is stored separately in IndexedDB; a local generation pointer makes full restores publish only after all files have been staged. Existing storage names and trip IDs remain compatible:

| Data | Storage keys |
| --- | --- |
| Trips and app selections | `trips_v1`, `active_trip`, `last_route`, `theme` |
| Expenses and checklists | `expenses_<id>`, `prep_<id>_<item>`, `chk_<id>_<dayIndex>` |
| Last day and converter choices | `lastday_<id>`, `conv_from_<id>`, `conv_to_<id>` |
| FX and visited stops | `fx_cache`, `visited_<id>` |
| Active legacy file generation | `tickets_generation_v1` (private local pointer, recreated on restore) |

After the complete app shell has been cached, itinerary viewing, local editing, visited controls and expense entry can work offline. Currency conversion uses saved rates or built-in estimates when fresh rates are unavailable. Converted totals can change when rates refresh; original expense amounts and currencies are retained.

**Road map tiles and external directions/booking destinations require internet.** A tile failure leaves the bundled Natural Earth overview visible, with land, lakes, major towns, and the same pins and controls. If the overview also cannot load, a labeled pins-only schematic remains available. The activity card includes stops without coordinates, and the dashed line is stop order, not road routing. No tiles are prefetched or downloaded for offline use. Clearing site/app data removes local records and previous files; browser storage can also be evicted. Exported full backups are separate files you can keep. A private full-backup file must be at most 96 MiB to open through the app’s Files restore flow.

## Privacy and external requests

The app stores trips on the device. Optional private sync uses Firebase Authentication and Firestore to share the itinerary, expenses and visits between devices signed in to the same approved account. Import and export use local files. Keep exported files private.

Network use includes:

- Your hosting origin for the HTML, JavaScript, styles, icons, guide.
- `open.er-api.com` for exchange rates.
- `tile.openstreetmap.org` for map tiles. Leaflet 1.9.4 is served with the app, not from a third-party CDN.
- External map or booking destinations when you open their links.

Opening an online map or directions shares the displayed area or chosen place with the corresponding provider. The offline overview is bundled with the app and makes no map-provider requests. It uses [Natural Earth 5.1.2 public-domain geometry](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson); see `scripts/build-atlas.py` for the reproducible build.

The service worker retains a legacy live-data allowlist; that does not mean weather or another FX provider is implemented. There is no weather feature in the current app. Do not add real personal trip records, exports or backups to the repository or preview fixtures.

## Source layout

See [code ownership](#code-ownership) for the module map and where to start a change.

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
| JSON import, day replacement, and backup validation | `assets/data.js`, `assets/backup-schema.js`; compatible full-backup transfer is in `assets/ticket-transfer.js` |
| Map, exchange rates, spending, or itinerary editing | `assets/map-view.js`, `assets/exchange-rates.js`, `assets/spending.js`, `assets/trip-editor.js` |
| Published assets and deployment | `scripts/release.cjs`, `service-worker.js`, `.github/workflows/pages.yml` |

Feature files export their functions and views. `App` delegates to those exports directly rather than overriding methods when a script loads. New trip writes go through the storage repository. After editing a runtime asset, run `node scripts/release.cjs --write` and `npm test`. The architecture test walks the actual module graph and checks offline coverage; the browser smoke test runs the same artifact that Pages publishes.
