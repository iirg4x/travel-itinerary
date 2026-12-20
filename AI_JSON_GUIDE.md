# AI Trip JSON — Generation Guide

Use this guide to turn a travel plan into the itinerary JSON accepted by the app. Keep the traveller's real itinerary in their local app or private export; do not add it to the source repository, screenshots, or public previews.

Every destination, hotel, date, coordinate, price, and booking example below is fictional. Bellora and Orven are sample destinations, and `example.com` links are placeholders, not working travel recommendations. Verify real opening times, prices, coordinates, and booking links when preparing an actual requested trip.

## About the app you're generating for

The app is a static, installable travel companion with four tabs: **Trip**, **Map**, **Spending**, and **Converter**. Tap a stop in the timeline or on the Map stop card to open it in Google Maps. Swipe the Map card to switch stops. Preparation and trip management are in the Trip header menu.

Trip data lives locally on the device. Approved accounts can turn on private sync for plans, expenses and stop visits. Checklist progress and attachments stay local. An itinerary JSON file contains the plan, including checklist definitions. It excludes expenses, checklist completion, visits, app selections and local files. Use **Back up all data** for those records. After enabling sync, even if signed out, restore backups in a separate browser profile where sync has never been enabled. Do not invent a backup file from this itinerary schema.

From **Your Trips → Import**, **Choose from Files** opens the file picker for a `.json` itinerary. Whole-trip file import, whole-trip JSON paste, and single-day JSON paste are separate flows:

- Open **Your Trips → Import**, then choose **Choose from Files** for an itinerary file or **Paste itinerary JSON** for copied JSON.
- To replace one day, select that day, tap the **Day N of M** counter in **Trip**, then **Paste or edit this day’s JSON**.
- Use **Restore a backup** only for a full backup exported by this app.

The app accepts existing hash links and the legacy itinerary shape documented here. Its four-tab interface does not require a new JSON format.

## Your task as the AI — a two-phase flow

1. **Agree on the plan.** Ask for missing trip dates, travellers, transport, accommodation, budget, and priorities only when they materially affect the itinerary. Propose a realistic sequence with time for travel, meals, and rest. Resolve uncertain bookings or restrictions before treating them as confirmed.
2. **Return the agreed JSON.** Once the user asks for the importable result, return one complete trip object, or one day object if they requested a single-day replacement. Use raw JSON without code fences or explanatory prose in that final output. A downloadable itinerary should be a single `.json` file.

Do not fabricate reservations, hotel confirmations, prices, or verified opening hours. Omit unknown optional fields rather than filling them with plausible-sounding facts. Do not include the user's expenses or completion state in generated itinerary JSON.

## The single most important thing

**Write specific stop labels.** A traveller should understand what they are doing without opening every detail field. Use `note` for context and `stopInfo` for practical information that changes what they need to do.

| ❌ Bad | ✅ Good |
|---|---|
| `label`: "Visit a viewpoint" | `label`: "Orven ridge — west lookout" |
| `label`: "Mountain top" | `label`: "Orven summit — ridge walk" |
| `label`: "Bridge" | `label`: "Bellora stone bridge + old town" |
| `label`: "Waterfall", `stopInfo.tip`: "A short woodland walk" | `label`: "Orven falls — woodland walk" |
| `label`: "Lake walk", `stopInfo.tip`: "Rowboat optional" | `label`: "Orven lake walk + optional rowboat hire", `note`: "Leave time for the lakeside path" |

Use natural, concise labels rather than generic activity categories. Keep transport and accommodation stops clear, and place the final overnight stop at the end of the day when it belongs in the plan.

## Areas, subareas and places

Keep `days[].timeline` as one chronological list. A stop may include optional `area` and `subarea` strings to make its place in the day clear:

```json
{ "time": "11:00", "label": "East garden gate", "area": "Bellora gardens", "subarea": "East garden", "placeQuery": "Bellora gardens east gate" }
```

The app displays **Day → main area → optional named subarea → places**. Adjacent stops with the same area share one heading; adjacent stops with the same subarea share a subordinate heading. A return to an earlier area appears again at its original point in the day. Never reorder stops to collect places under an area.

Use only areas and subareas established by the source itinerary or the traveller. Omit unknown group fields. The app can display conservative headings for older files from explicit geographic metadata, shared named places and limited verified regional aliases, without changing the saved stops. Explicit `area` and `subarea` values remain authoritative; do not rely on fallback grouping when the source supplies a known hierarchy. An explicit empty string opts that field out of automatic fallback. Do not repeat the POI label as its area or subarea, or add a redundant subarea for every individual stop. Never assign a stop that names alternative towns to one town unless the source resolves that choice.

An optional `directionsUrl` may hold a verified absolute `http` or `https` map/directions link. It takes precedence over the legacy `mapUrl` alias, `placeQuery` and coordinates when opening Directions. For portable pins, provide trustworthy numeric `lat` and `lon` when known, and omit them otherwise. The app can also read an explicit coordinate pair in supported Google Maps search or directions links, Apple Maps destination links, and OpenStreetMap marker links. It does not follow short links or mistake a map viewport center for a pin. A limited offline Swiss place-name fallback can recognize some public places, but do not rely on it in generated itineraries. Unpinned stops remain in the activity card without a point or invented coordinates.

These additions are optional extensions of the existing JSON shape, not a replacement schema. Preserve existing IDs, `_visitId`, notes, bookings, route links, coordinates and unknown fields when editing a user's exported file. Do not generate completion IDs or copy local progress into a new itinerary.

## Optional incoming travel time

`incomingTravelMinutes` on a stop is an explicitly supplied non-negative whole number of minutes **from the previous stop**, not the length of the visit. Omit it when no source or traveller estimate exists. The app labels it as an estimate between main-area segments; it does not calculate road routing.

A trip, day or stop may have a verified IANA `timeZone`, such as `Europe/Paris`. Stop overrides day, which overrides trip. Only exact `HH:mm` arrival times with a valid date and unambiguous time zones produce a calculated Leave by time. Never infer a time zone from the device clock or invent a leg duration. Keep free-form/ranged time text when that is what the source provides; it simply cannot support Leave by.

The editor may write `incomingTravelFromStopId` to bind a leg to its actual preceding stop. Preserve this field in an existing export; do not generate stop IDs or bindings for a new plan. Changing the preceding stop makes that old estimate inapplicable until the traveller updates it.

## When to use `stopInfo` — and when NOT to

Use practical fields sparingly. A casual meal, open public viewpoint, or routine hotel arrival usually does not need a block of opening hours, fees, duration, parking, and tips.

### `parking` — only when it actually matters

| ✅ Worth saying | ❌ Don't bother |
|---|---|
| "Bellora gardens east gate car park" | "Parking available" without useful detail |
| "Orven ridge shuttle car park; walk to the trailhead" | "Hotel parking" when the hotel instructions already cover it |
| "Park at Bellora's outer gate and walk into the old town" | Parking information on a walking-only day |

Only include parking information that has been checked for the actual destination. All examples here are fictional.

### `fee` — only for **paid** attractions

Use a number for the entry fee, or the existing `{ "chf": number, "note": string }` shape when the amount needs context. The historical key name `chf` is retained for compatibility; the app displays both forms in the trip's `baseCurrency`. Do not rename this key to the selected currency code.

Omit `fee` when the price is unknown or the stop does not need a cost callout. The app accepts `0` for free entry, but there is no need to mark every free public place. Never guess an entry price.

### `hours` — only for **non-obvious** operating times

| ✅ Worth saying | ❌ Don't bother |
|---|---|
| "Bellora gardens: 10:00–18:00; last entry 17:00" | "Open all day" without a reason to mention it |
| "Orven ridge shuttle: last return 17:30" | "Open during business hours" |
| "Bellora museum: timed entry at 11:00" | A generic "24/7" on an airport arrival |

### `duration` — only when worth budgeting

| ✅ Worth saying | ❌ Don't bother |
|---|---|
| "Allow 2 hours for Orven ridge walk" | A duration on every casual stop |
| "About 75 minutes around Orven lake" | A guessed duration for an airport arrival |
| "45-minute Bellora garden visit" | "1.5 hours" for an ordinary dinner without a timing constraint |

### `tip` — only **actionable** insider advice

| ✅ Worth saying | ❌ Don't bother |
|---|---|
| "Use Bellora gardens' east entrance to avoid the stairway" | "It's beautiful" |
| "Check the Orven ridge conditions before leaving" | "Bring a camera" |
| "Arrive 15 minutes before the Bellora museum entry time" | "Have fun" |
| "Keep the saved booking ready at the entrance" | "Make a reservation" without naming what needs booking |

### Rule of thumb

Keep contextual description in `note`. Include only the `stopInfo` fields that are useful for that stop, and omit the entire object when none applies. A day with many stops does not need many highlighted stops: one to three meaningful highlights is usually enough.

## Schema

The following is a fictional one-day trip. `jsonc` comments explain optional values; the final file returned to the user must be ordinary JSON with no comments.

```jsonc
{
  "id": "bellora-day", // Optional for a new trip; preserve an existing ID when editing.
  "name": "A day in Bellora",
  "startDate": "2027-05-16",
  "endDate": "2027-05-16",
  "travelers": 2,
  "baseCurrency": "EUR",
  "homeCurrency": "AED",
  "budget": 800,
  "tags": ["🌿 Gardens", "🌊 Coast"],
  "hotels": [
    {
      "name": "Harbour House",
      "nights": "16 May 2027",
      "loc": "Bellora harbour",
      "url": "https://example.com/harbour-house"
    }
  ],
  "bookings": [
    {
      "ico": "🎟",
      "label": "Bellora gardens",
      "url": "https://example.com/bellora-gardens"
    }
  ],
  "prep": [
    {
      "title": "Before leaving",
      "items": [
        {
          "id": "garden-booking",
          "text": "Save the Bellora gardens booking",
          "hint": "Have the booking available on the device"
        }
      ]
    }
  ],
  "days": [
    {
      "title": "Gardens and harbour",
      "date": "2027-05-16",
      "town": "Bellora",
      "lat": 45.0,
      "lon": 12.0,
      "tags": ["🌿 Gardens", "🚶 Old town"],
      "routeMapUrl": "",
      "checklist": ["Confirm garden booking", "Bring a water bottle"],
      "costs": [{ "n": "Garden entry", "c": 12 }],
      "timeline": [
        {
          "time": "11:00",
          "label": "Bellora gardens — east entrance",
          "placeQuery": "Bellora gardens east entrance",
          "lat": 45.001,
          "lon": 12.002,
          "kind": "highlight",
          "note": "Follow the shaded garden path",
          "stopInfo": {
            "parking": "East gate car park",
            "fee": { "chf": 12, "note": "Fictional adult admission" },
            "hours": "10:00–18:00",
            "duration": "2 hours",
            "tip": "Use the east entrance"
          },
          "bookLink": {
            "label": "Garden booking",
            "url": "https://example.com/bellora-gardens"
          }
        },
        {
          "time": "19:00",
          "label": "Harbour House — return for the evening",
          "placeQuery": "Harbour House Bellora",
          "lat": 45.003,
          "lon": 12.004,
          "kind": "sleep"
        }
      ]
    }
  ]
}
```

### Field reference

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Optional on creation. Keep an existing trip's ID unchanged when editing it. |
| `name` | string | Required trip name. |
| `startDate` / `endDate` | `YYYY-MM-DD` | Required valid dates; end must not precede start. |
| `travelers` | integer | Number of travellers. |
| `tagline` | string | Legacy metadata; accepted for compatibility but not shown in the app. Omit for new trips. |
| `baseCurrency` / `homeCurrency` | ISO 4217 code | Local itinerary amounts and the traveller's display currency. |
| `budget` | number | Optional cap in `homeCurrency`; omit if unused. |
| `tags` | string[] | Short trip themes. |
| `hotels` | array | Optional accommodation in stay order. |
| `bookings` | array | Optional trip-level booking links. |
| `prep` | array | Optional checklist sections and item definitions. Completion is stored separately. |
| `days` | array | Day objects in travel order. |
| **Hotel** | | |
| `name` | string | Accommodation name. |
| `nights` | string | Human-readable stay dates or nights. |
| `loc` | string | Area or location. |
| `url` | string | Optional verified HTTP(S) website or map link. |
| **Day** | | |
| `title` | string | Specific description of the day. |
| `date` | `YYYY-MM-DD` | Use the intended calendar date. |
| `town` | string | Optional base town. |
| `lat` / `lon` | number | Optional map centre in decimal degrees. |
| `tags` | string[] | Short, specific day themes. |
| `routeMapUrl` | string | Usually leave blank; directions can be built from stops' `placeQuery`. Supply a verified HTTP(S) route only when needed. |
| `checklist` | string[] | Concrete day-of tasks. Completion is stored separately. |
| `costs` | `{n,c}[]` | Optional paid items: `n` is the name, `c` the per-person amount in `baseCurrency`. |
| `timeline` | array | Stops in time order. |
| **Stop** | | |
| `time` | `HH:MM` | 24-hour local time. |
| `label` | string | Specific, readable stop name. |
| `placeQuery` | string | A precise map-search name, omitted for vague activities. |
| `lat` / `lon` | number | Optional exact location; supply both together in decimal degrees. |
| `note` | string | Context, atmosphere, or a short explanation. |
| `kind` | enum | `"normal"`, `"highlight"`, or `"sleep"`. Use highlights sparingly. |
| `placeIcon` | string | Optional override for the timeline icon: `pin`, `park`, `bus`, `station`, `train`, `cable`, `airport`, `hotel`, `food`, `landmark`, `scenic`, `walk`, `car`, `shop`, `boat`. Omit for automatic selection. |
| `optional` | boolean | Use `true` for a skippable stop. This shows the Optional badge; keep “(optional)” out of the label. |
| `stopInfo` | object | Optional `parking`, `fee`, `hours`, `duration`, and `tip` fields. |
| `bookLink` | `{label, url}` | Optional readable label and verified HTTP(S) booking URL. |

### `bookLink` — Klook preference

Booking links are optional HTTP(S) metadata retained in itinerary JSON; the in-app stop tap goes to Google Maps instead. The fictional documentation example uses a placeholder:

```json
{
  "bookLink": {
    "label": "Bellora garden booking",
    "url": "https://example.com/bellora-gardens"
  }
}
```

Only include a booking link when it is relevant. Never imply that a linked booking has already been purchased unless the user has confirmed that.

## Hotels — accommodation in Essentials

Use the `hotels` array for known or requested accommodation. Keep stays in travel order. Include a readable location and dates when known; do not invent a booking, room price, or confirmation.

```json
{
  "hotels": [
    {
      "name": "Harbour House",
      "nights": "14–20 May 2027",
      "loc": "Bellora harbour",
      "url": "https://example.com/harbour-house"
    }
  ]
}
```

A final `kind: "sleep"` stop can identify where the day ends. The hotel array supplies trip-level stay information; these are related fields, not expense transactions.

## Bookings & Prep — imported information in Essentials

### `bookings` — useful booking links

Keep the trip-level booking list short and relevant. It can repeat a stop's `bookLink` for convenient access. A link is not proof of a paid reservation.

```json
{
  "bookings": [
    {
      "ico": "🎟",
      "label": "Bellora gardens",
      "url": "https://example.com/bellora-gardens"
    }
  ]
}
```

Use `label` and `url` for each item. `ico` is optional display text. Do not add links merely to fill this section.

### `prep` — the preparation checklist

Tailor item definitions to the trip and keep each `id` stable when editing an existing plan. Checklist completion is local app state and is not generated by this schema.

```json
{
  "prep": [
    {
      "title": "Before departure",
      "items": [
        {
          "id": "save-bookings",
          "text": "Confirm Bellora accommodation and activities",
          "hint": "Keep the confirmations available on the device"
        },
        {
          "id": "pack-walking-shoes",
          "text": "Pack walking shoes for Orven ridge",
          "hint": "Check the actual forecast before packing"
        }
      ]
    }
  ]
}
```

For a real trip, verify destination-specific requirements rather than copying fictional examples or guessing visa, insurance, weather, plug, or emergency-number details. Omit this section if the user does not need it or the facts are unknown.

## Geolocation — `lat` / `lon`

Supply both coordinates together for a known fixed location. Use decimal degrees: latitude from -90 to 90 and longitude from -180 to 180. Omit both if the location is vague or uncertain.

```json
{
  "time": "11:00",
  "label": "Bellora gardens — east entrance",
  "placeQuery": "Bellora gardens east entrance",
  "lat": 45.001,
  "lon": 12.002,
  "kind": "highlight",
  "note": "Fictional location used only to demonstrate the schema"
}
```

The coordinates above are synthetic fixture values. They do not identify a verified attraction. For real itineraries, use the entrance or stop the traveller needs, not a guessed town centre. Keep `placeQuery` useful even when coordinates are supplied.

## Anti-patterns to avoid

### 1. Pill spam on obvious stops

```jsonc
// Bad: a routine arrival does not need a metadata field for everything.
{
  "time": "09:00",
  "label": "Arrive in Bellora",
  "placeQuery": "Bellora arrival point",
  "kind": "normal",
  "stopInfo": {
    "fee": 0,
    "hours": "Open all day",
    "duration": "1 hour"
  }
}
```

For an ordinary arrival, use a clear label and any necessary transport note; omit the unhelpful `stopInfo` fields.

### 2. Generic labels with info dumped to fields

```jsonc
// Bad: the label hides the actual stop.
{
  "time": "16:30",
  "label": "Viewpoint",
  "placeQuery": "Bellora lighthouse north headland",
  "kind": "highlight",
  "stopInfo": { "tip": "This is the north headland lighthouse walk" }
}
```

Use `label: "Bellora lighthouse — north headland walk"`. Put atmosphere in `note`, and reserve `tip` for advice that changes what the traveller does.

### 3. Hours / fee filled with meaningless values

```jsonc
// Avoid generic filler like this; omit unknown or unnecessary fields.
{
  "stopInfo": {
    "fee": 0,
    "hours": "Business hours",
    "duration": "Some time",
    "tip": "Enjoy the visit"
  }
}
```

### 4. Restating the obvious

```jsonc
// Bad: the practical fields add no information.
{
  "label": "Lunch at Bellora harbour",
  "placeQuery": "Bellora harbour",
  "stopInfo": { "tip": "Eat lunch", "duration": "Lunch time" }
}
```

### 5. Generic tags

```jsonc
// Prefer specific themes such as these over generic "Travel" or "Activities".
{ "tags": ["🌿 Bellora gardens", "🥾 Orven ridge"] }
```

## Two good examples to model on

### Example A — a richly-labelled day (mountain trip)

This example is fictional. Its names, coordinates, transport details, and times are placeholders.

```json
{
  "title": "Orven ridge and lake",
  "date": "2027-09-09",
  "town": "Orven",
  "lat": 46.1,
  "lon": 10.2,
  "tags": ["🥾 Ridge walk", "🏞 Lake path"],
  "timeline": [
    {
      "time": "09:00",
      "label": "Orven ridge — shuttle to the trailhead",
      "placeQuery": "Orven ridge shuttle car park",
      "lat": 46.101,
      "lon": 10.201,
      "kind": "highlight",
      "note": "Start with the ridge section while there is time to spare",
      "stopInfo": {
        "parking": "Shuttle car park below Orven ridge",
        "hours": "Last return shuttle 17:30",
        "tip": "Check trail conditions before leaving"
      },
      "bookLink": {
        "label": "Orven shuttle booking",
        "url": "https://example.com/orven-shuttle"
      }
    },
    {
      "time": "13:00",
      "label": "Orven lake — picnic and lakeside walk",
      "placeQuery": "Orven lake picnic area",
      "lat": 46.102,
      "lon": 10.202,
      "kind": "normal",
      "note": "Leave a relaxed afternoon for the lake path"
    },
    {
      "time": "18:00",
      "label": "Pine Lodge — return for the evening",
      "placeQuery": "Pine Lodge Orven",
      "lat": 46.103,
      "lon": 10.203,
      "kind": "sleep"
    }
  ]
}
```

Specific labels carry the plan. Practical metadata appears where the shuttle and trail decision need it, rather than on every stop. No stop implies a real booking or verified mountain condition.

### Example B — a richly-labelled day (city + nature)

This is also fictional. The fee uses the legacy `chf` key, but the containing trip's `baseCurrency` determines the displayed currency.

```json
{
  "title": "Bellora gardens and harbour",
  "date": "2027-05-16",
  "town": "Bellora",
  "lat": 45.0,
  "lon": 12.0,
  "tags": ["🌿 Gardens", "🌊 Harbour"],
  "timeline": [
    {
      "time": "11:00",
      "label": "Bellora gardens — east entrance",
      "placeQuery": "Bellora gardens east entrance",
      "lat": 45.001,
      "lon": 12.002,
      "kind": "highlight",
      "note": "Follow the shaded paths before heading to the harbour",
      "stopInfo": {
        "fee": { "chf": 12, "note": "Fictional adult admission" },
        "hours": "10:00–18:00",
        "duration": "2 hours",
        "parking": "East gate car park",
        "tip": "Keep the saved booking ready at the entrance"
      },
      "bookLink": {
        "label": "Garden booking",
        "url": "https://example.com/bellora-gardens"
      }
    },
    {
      "time": "13:00",
      "label": "Bellora harbour — lunch by the waterfront",
      "placeQuery": "Bellora harbour waterfront",
      "lat": 45.002,
      "lon": 12.003,
      "kind": "normal"
    },
    {
      "time": "19:00",
      "label": "Harbour House — return for the evening",
      "placeQuery": "Harbour House Bellora",
      "lat": 45.003,
      "lon": 12.004,
      "kind": "sleep"
    }
  ]
}
```

The paid stop has a fee, hours, parking, duration, and useful booking link. Lunch and the overnight stop remain simple.

## Single-day JSON (editing one day in-app)

For a request to add or rework just one existing day, return one **day object**, not a whole trip. In the app, select the intended day, tap the **Day N of M** counter in **Trip**, then **Paste or edit this day’s JSON**. Pasting there replaces that day's plan; whole-trip import is a different flow.

```json
{
  "title": "Bellora old town and harbour",
  "date": "2027-05-17",
  "town": "Bellora",
  "tags": ["🚶 Old town"],
  "timeline": [
    {
      "time": "10:00",
      "label": "Bellora stone bridge — old town walk",
      "placeQuery": "Bellora stone bridge",
      "lat": 45.004,
      "lon": 12.005,
      "kind": "highlight",
      "note": "Fictional example of a replacement day"
    },
    {
      "time": "19:00",
      "label": "Harbour House — return for the evening",
      "placeQuery": "Harbour House Bellora",
      "lat": 45.003,
      "lon": 12.004,
      "kind": "sleep"
    }
  ]
}
```

A day follows the **Day** schema: provide its `title`, intended `date`, and ordered `timeline`; add optional fields only when useful. The same label, note, geolocation, and `stopInfo` guidance applies. Agree on whole-trip versus single-day mode before returning raw JSON so the user chooses the correct import control.

## Pre-flight checklist before you return JSON

- [ ] Every stop label is specific and useful without opening a detail sheet.
- [ ] Context lives in `note`; practical information lives in `stopInfo`.
- [ ] Optional fees, hours, duration, parking, and tips are meaningful and verified for a real trip.
- [ ] Unknown facts are omitted rather than invented.
- [ ] Highlights are selective; the final overnight stop uses `kind: "sleep"` when appropriate.
- [ ] `placeQuery` identifies a useful map destination; vague activities omit it.
- [ ] Coordinates are decimal degrees, supplied as a pair, and verified for real fixed-location stops.
- [ ] Booking URLs are relevant HTTP(S) links; no invented confirmations or booking listings.
- [ ] Tags describe the day; hotel stays are ordered; prices are not fabricated.
- [ ] Prep item IDs remain stable when editing; checklist definitions do not include completion state.
- [ ] `costs`, if supplied, use per-person amounts in `baseCurrency`.
- [ ] Trip dates are valid ISO dates; days and 24-hour stop times are ordered coherently.
- [ ] Existing trip IDs and relevant metadata are retained when revising an exported itinerary.
- [ ] The output matches the requested whole-trip file/paste or single-day paste flow.
- [ ] The output is itinerary JSON, not a full backup and not an expense export.
- [ ] The final response is one raw JSON object, without prose or code fences, or one downloadable `.json` file when requested.

Return only the agreed JSON deliverable once the plan is ready.
