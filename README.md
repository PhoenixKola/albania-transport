# Tirana Transport

Bus times, lines, maps and trip planning for Tirana, built on the city's open GTFS data.

- `ingest/` downloads the city GTFS feed and writes JSON into `data/`
- `data/` is the published feed
- `mobile/` is the Expo app
- `docs/` is the public data sources page and a copy of the feed
- `.github/` refreshes `data/` every day

## Feed

`data/latest.json` says which feed is current. The app compares its hash and downloads `data/feed.json`, one compact file (about 450 KB). The larger files listed under `files` are kept for installed 1.x apps and cover a rolling six months, to keep that download small.

The feed repairs trips whose published running time is an obvious typo. The rule and its tests are in `ingest/compact.ts` and `ingest/compact.test.ts`.

```
cd ingest
npm ci
npm run ingest
npm test
```

## App

```
cd mobile
npm ci
npm run seed        # copies data/feed.json into the app so it works offline from first launch
npm test
npm run typecheck
npx expo run:android
```

The map uses MapLibre Native, so the app needs a development build and does not run in Expo Go. No API keys are needed. `npx expo start --web` gives a quick browser preview.

Release: `eas build -p android --profile production`

## Credits

Timetable by the Municipality of Tirana, Directorate of Transportation and Road Traffic, CC BY-SA 4.0. Map by OpenFreeMap, © OpenMapTiles, data from OpenStreetMap. This app is independent and not affiliated with the municipality.
