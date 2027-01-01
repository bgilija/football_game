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

## Events

Files in `packages/content/src/life/events`, one for each theme. A new file has to be added to `life/events.ts`. All words are
pairs of English and Serbian.

```json
{
  "id": "homework",
  "who": null,
  "needs": "season age<30",
  "pause": 130,
  "t": ["Mathematics in the evening", "Matematika uveče"],
  "x": ["Your little brother has a test tomorrow.", "Mlađi brat sutra ima kontrolni."],
  "c": [
    [
      "Solve it together",
      "Rešite ga zajedno",
      "family+6 energy-1",
      "He gets top marks.",
      "Dobija peticu.",
      { "chance": 0.6, "bad": "family+4 calm-1", "badText": ["He does not.", "Ne dobija."] }
    ],
    ["Tell him a story", "Ispričaj mu nešto", "family+3 calm+2", "He laughs.", "Smeje se."]
  ]
}
```

- `who`: `coach`, `mate`, `partner`, `agent` or `null`. The event comes only when there is such a person, whose face is shown.
- `needs`: all of these have to be true. The facts are listed in `Life.facts`: `injured`, `!pet`, `age>=18`, `flag:vice`,
  `hobby:guitar>=5` (the level). An event that needs `journey` comes only on a journey.
- `pause`: weeks before it can come again, 40 if missing, at least 30. 9999 means once in a career.
- `c`: two to four choices with label, effects and result. Effects are `coach mates fans partner family agent sponsors media
energy fame calm` in points, and `money` in weekly wages. 2 is little, 8 is a lot.
- **Every choice has a price.** What it gives to one it takes from another, or it costs energy or money, or it may go wrong. No choice
  may be better than another in everything, and the best may not be far better than the second. `life.test.ts` checks this with
  the weights fame 5, money 6, calm 1.5 and energy 0.35. The hint names whom a choice is about, but not whether they will like it.
- The last part of a choice is optional: `mem` (-3 to 3, how somebody remembers it), `chance` with `bad` and `badText`,
  `on` (a relation, `fame` or `calm` that changes the chance by up to 0.2), `flag`,
  and `next` with `in`: the next event of the chain and the weeks until then. That event has `"step": true`.
- `{name}` is the person and `{club}` the club, never inflected, so a Serbian sentence needs them in the nominative.
- The player is a man, the partner and the agent may be anybody. The tone is warm and funny: no alcohol, drugs, sex, politics,
  religion or jokes about nations.

## Items, sponsors and news

One row for each thing, in `packages/content/src/life/<category>.json`. The first part is the id, which is written into saves and must
never change. `life-schema.ts` describes the order of the others. An example of each kind:

```json
["b23", "Čigra", "zvrkon", 1600, "dry", 10, "dribbling+4 pace+1", "pink", 12]
["g15", "headband", "Headband with a sensor", "Traka sa senzorom", 11000, "vision+1.5", 5, "cyan"]
["s062", "jacket", "Leather jacket", "Kožna jakna", 850, 10, "black", 0]
["v22", "car", "Convertible", "Kabriolet", 92000, 33, 180, 0.45, "red"]
["p08", "flat", "Flat by the river", "Stan pored reke", 240000, 21, 260, 3, 0.8, 9]
["h28", "plant", "Lemon tree", "Limun u saksiji", 85, "yellow", "calm+0.3 energy+0.1"]
["c10", "shirts", "Shirt of a local hero", "Dres lokalnog junaka", 420, 4, 14]
["t05", "cat", "Cat from the shelter", "Mačka iz azila", 0, 8, 1.5, 0.7, "grey"]
["w02", "physio", 2, "Physiotherapist", "Fizioterapeut", 850]
["n12", "food", "Ice cream parlour", "Poslastičarnica", 110000, 0.62, 0.6]
```

- Boots: name, brand (the id of a sponsor), price, ground, matches, bonus, colour, fame that is needed.
- Clothes: price, points of style, colour, fame. Vehicles: price, style, weekly cost, share of the strain of journeys that is gone.
- Property: price, style, weekly cost, energy, calm, places for furniture. Furniture of a new kind needs a drawing in `room.ts`.
- Collections: price, usual change of the value in percent per year, and its spread. Businesses: price, percent per week, risk.
- A new kind needs its name `kind.<kind>` in both languages.

A sponsor in `sponsors.json` is `["zvrkon", "Zvrkon", "boots", 3, "blue", "orange"]`: id, name, field, rank 1 to 5 and colours. A line of
news in `stories.json` is `["goal", "H", "kind", "{me} scores, {score}", "{me} pogađa, {score}"]`: what has to happen, headline (`H`) or
supporter (`F`), and whether only friendly or only unfriendly papers print it. Topics are the kinds of `News` and those in
`Life.afterMatch`.
