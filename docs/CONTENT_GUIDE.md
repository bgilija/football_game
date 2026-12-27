# Content guide

## The world

Made by `npm run world` and never edited by hand. A club in `packages/content/src/world.json` is a list:

```json
["Grom Niš", "NIS", "Niš", 4, 2, 1, 2, 5, 33, 1931, 72.1]
```

name, short name, city, first and second colour, kit pattern, shape, division and symbol of the badge, year of
foundation, strength at the start. Colours are places in `COLORS`, symbols places in `SYMBOLS`.

To add a country, add a row to `tools/world/countries.ts`: code, group of languages, strength of the first league,
clubs in each league, and the flags `c` (season within a calendar year) and `p` (play-off). Natural Earth supplies
the cities unless `cities.ts` has a list. New symbols go to the end of `packages/content/src/symbols.ts`.

## Changed names

People can export and import this file. Unknown fields or ids are refused:

```json
{
  "format": "pixel-career-names",
  "version": 1,
  "clubs": { "RS-1": { "name": "New Name", "short": "NEW" } },
  "leagues": { "RS/1": "My league" },
  "players": { "RS-1/10.144": "Somebody Else" }
}
```
