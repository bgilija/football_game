# Pixel Career

A retro football career game for phones. You guide one player from the age of 16 to
retirement: play the key moments of each match with realistic ball physics, and live
the player's life between matches. Offline, portrait, English and Serbian.

**Status:** early development. A whole career can be played, from the youth side to the hall of fame, with training,
transfers and the national team, among 3,037 invented clubs. Between the matches there are people with a memory,
245 events, money and debts, 529 things to buy, a home, sponsors and a newspaper.
Progress is tracked in [docs/PROGRESS.md](docs/PROGRESS.md) and the full specification, in
Serbian, is [GAME_PLAN.md](GAME_PLAN.md).

## Run it

1. Install [Node.js](https://nodejs.org) 26 or newer.
2. Clone this repository and open a terminal in its folder.
3. `npm ci`
4. `npx playwright install chromium` (needed only for browser tests and screenshots)
5. `npm run dev`, then open http://localhost:5173. To play on a phone in the same network,
   run `npm run dev -- --host` and open the address it prints

## Play on a phone

Every version of `main` is on https://bgilija.github.io/football_game/versions.html, as a page that can be installed and played
offline, and as an APK for Android.

## Commands

| Command                  | What it does                                                         |
| ------------------------ | -------------------------------------------------------------------- |
| `npm run dev`            | development server                                                   |
| `npm run verify`         | lint, types, unit tests, commit rules and browser tests              |
| `npm run gate -- M3`     | every check up to a milestone, ending in `GATE M3: PASS` or `FAIL`   |
| `npm run shots`          | screenshots of all screens in 3 phone sizes, into `artifacts/shots/` |
| `npm run season -- RS 3` | tables of a country for some seasons, here three in Serbia           |
| `npm run world`          | makes the committed clubs and leagues again from their sources       |
| `npm run check:commits`  | author and wording rules for the commit history                      |
| `npm run icons`          | makes all icons from `public/icon.svg`                               |
| `npm run android:key`    | makes the signing key for test versions, once, by the owner          |
| `npm run format`         | formats all files                                                    |

`npm run build:android` needs the Android SDK. The workflow `Phone` does the same on GitHub. `npm run play` is reserved.

## Where things are

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Contribution rules are in [AGENTS.md](AGENTS.md).

## License

No license has been granted. The source is public to read, but all rights are reserved.
Third-party material is listed in [docs/LICENSES.md](docs/LICENSES.md).
