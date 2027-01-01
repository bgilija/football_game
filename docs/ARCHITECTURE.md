# Architecture

```
app.config.ts ──► ui ──► game ──► core
                   │       │       ▲
                   └───────┴► content
                         bots ─────┘
```

An arrow means "imports". `core` imports nothing, so bots can play thousands of matches in Node.

| Package   | Responsibility                                              | State               |
| --------- | ----------------------------------------------------------- | ------------------- |
| `core`    | physics, AI, match, world, career, life, economy, save      | up to life and save |
| `content` | items, events, sponsors and leagues as JSON, with schemas   | world, names, life  |
| `game`    | Phaser scenes, input, camera, effects                       | moment scene, lab   |
| `ui`      | Preact screens in a DOM layer above the canvas, translation | match, career, life |
| `bots`    | automatic players and balance measurements                  | moments, matches    |

Packages are npm workspaces that export TypeScript source. Vite bundles them for the app, and Node
runs them directly by stripping types, so there is no separate build step for tools.

## Deterministic core

The same seed and the same inputs must give the same state bit for bit, on every device.

- `clock.ts`: `FixedStepper` turns frame times into whole steps of 1/120 s. The app owns the real
  clock and slow motion; core only sees steps. `alpha` is used to interpolate rendering.
- `rng.ts`: seeded `Rng`. Give each system its own `fork('label')`, so that adding a random call
  in one system does not change another. `state()` goes into the save file.
- `dmath.ts`: sine, exponent, logarithm and others built from exactly specified operations.
  Built-in versions may differ between Android and iOS engines.
- `hash.ts`: `hashState` fingerprints plain data and rejects `NaN`.
- `probe.ts`: a small simulation used only to compare engines. The match simulation will replace it.

Three things enforce this: lint rules for `packages/core`, its own `tsconfig.json` without DOM or
Node types, and `tests/e2e/determinism.spec.ts`, which compares Node with Chromium (and WebKit in CI).

## Ball physics

`packages/core/src/physics`, in metres and seconds. The origin is the centre spot, x runs along the
pitch, y to the left and z up. A ball position is the position of its centre, so it rests at 0.11 m.

- `ball.ts`: `stepBall(ball, world, onEvent)` advances one step: forces, then net, then movement.
  `kick` sets velocity and spin. `Ball` is plain data, so `copyBall` and a loop predict the future.
  Events (`bounce`, `post`, `bar`, `body`, `net`, `goal`) drive sound, effects and scoring.
- `sweep.ts`: finds the exact moment of contact along the path. Posts, the bar and players are
  capsules. Nothing is sampled, so speed cannot cause tunnelling.
- Nets: a ball inside is held by springs on four panels (`inGoal`), a ball outside is pushed away from
  the panel it touched first (`outerFace`). `net.ts` holds the visible wave and never affects the ball.
- `surface.ts`: dry, rain, mud and snow.

`packages/bots` measures the reference table and fires random shots that check physical rules after
every step.

## Moments

`packages/core/src/match` holds one playable chance as a state machine:

`intro` (still picture) → `live` (running) → `aim` (slow time) → `contact` (point on the ball) →
`flight` → `over`.

- `kinds.ts`: the 21 kinds with their group, side, objective and time. `isSuccess(outcome)` says which
  ends are good.
- `layout.ts`: where everybody starts, from the seed. A `Script` tells a computer player what this kind
  of moment needs from him, for example a cross after half a second.
- `moment.ts`: `Moment.step(commands, onEvent)` advances 1/120 s of real time. Slow motion runs fewer
  world steps. Everything a player does is a `Command`, so touch, bots and replays use the same path.
  The attack always goes towards +x, also when the played person defends.
- `guide.ts`: turns a rough pass of the played person to the teammate he meant. `Moment.preview` and `passTarget`
  use the same function, so the screen shows what will really be struck.
- `state` is plain data. `clone(luck)` plays ahead, if wanted with other random events. After a failed
  shot, `#explain` replays it without pressure, tiredness and so on.
- A ball in the air can be struck before it arrives: the strike waits in `state.pending`.
- Random numbers come from named forks of the `luck` seed, so timing does not change the luck.

### Computer players

In `packages/core/src/ai`. Each decides several times a second, better ones more often.

- `threat.ts`: chance of a goal from each of 12 × 8 fields. The match simulation will use the same map.
- `passing.ts`: chance that a pass arrives, high balls, the offside line.
- `attack.ts`: rates shooting, passing and dribbling with the ball, and looks for an open, onside and
  dangerous place without it.
- `defence.ts`: one presses, one covers, the others mark. The last men run back instead of diving in.
- `keeper.ts`: position, saves, gathering loose balls.

### Balls from the air and rebounds

Kinds with `meetAt` drop the ball to the played person. `meetingPlace` is where he has to stand. If he is
there in time, the phase `meet` begins and one `contact` command hits the ball.

`#playOn` keeps a moment going while the ball is loose. `verdict` is the result if nothing better follows,
and `rebounds` counts how often that happened. `#settle` waits until the ball lies at the feet of its new
owner before the result is shown.

### Solvable moments

`generateMoment` in `packages/bots` changes the seed until some way of playing works often enough with the
attributes of this player. The practice screen does this in a web worker for the next moment while the
current one is played.

## The match

`packages/core/src/matchday` plays a match around the moments. `Match.advance()` plays a minute and returns
its events. When `state.request` is set, the moment has to be played and its `summarise(moment)` given to
`resolve`. `upcoming` and `momentSetup` allow preparing it in advance: the setup does not change until then.

- `chances.ts`: expected goals from the strength of the teams, and the quality of single chances.
- `plan.ts`: how many moments he gets and which kinds fit his position.
- `rating.ts`: worth of every ending. `KIND_VALUE` holds what an average bot gets out of each kind.
- `match.ts`: minutes, cards, injuries, substitutions, the decisions of the coach and set pieces.
- `squad.ts`: a team of 18 with a given strength, until the world of M5 brings real squads.

`packages/bots/src/match-play.ts` plays whole matches and `season.ts` whole leagues. In `packages/ui`,
`match/feed.ts` puts events into words, `match/pace.ts` decides how long they stay, and `MatchScreen.tsx`
switches between the report and `MomentStage.tsx`, which practice uses too.

## The world

`npm run world` makes `packages/content/src/world.json` from `tools/world`: `countries.ts` and `cities.ts` say what
exists, `words.ts` holds the dictionaries, `fetch.ts` downloads the sources into `artifacts/sources`, and
`names.ts` refuses everything that is too near to a real name. The result is committed. Changing any of these
changes the world for everybody, so do it only before the first release.

`packages/core/src/world` knows clubs only as numbers:

- `calendar.ts`: 52 weeks from July. Each country has a _phase_, the weeks since its season began.
- `league.ts` and `results.ts`: fixtures, tables, quick results and penalties.
- `world.ts`: `World` answers questions (`table`, `leagueRound`, `cup`, `groups`, `knockouts`) for the present week
  and `advance()` goes to the next one. `appointments()` are the matches of the followed club, `record()` writes a
  played result down, and `outcome()` tells how a match ends when nobody plays it.
- `people.ts`: `squadOf` calculates the players of a club for a year.

`packages/core/src/save` writes and reads files with a version, a hash and migrations. **To change what is saved,
raise `SAVE_VERSION` and add a migration.** `packages/ui/src/world/storage.ts` keeps three slots in IndexedDB: a new
file is read back before it replaces the old one, which stays as a backup.

`packages/content/src/pack.ts` checks files with changed names. `Names` in `packages/ui/src/world/names.ts` turns
numbers into words with these changes applied. `npm run season -- RS 3` prints tables in the terminal.

## The career

`packages/core/src/career`: `CareerState` is plain data about the played person, and `Career` lets him live in a
`World`. A week goes like this: `engagements()` tells which matches concern him and what the coach has in mind.
Each is either played (`matchSetup`, then `finish`) or calculated (`simulate`). `advance()` ends the week: growth, energy,
contracts, offers, awards, and then `world.advance()`. It refuses to go on while `decision` is not null.

- `growth.ts`: the formula of plan section 9.2 and how a change is spread over the attributes.
- `selection.ts`: status in the team and the squad with him in it. `performance.ts`: matches that nobody plays.
- `contract.ts` and `market.ts`: wages, talks, and the clubs that want him. `awards.ts`: scorers and honours.

`state.news` collects what happened, and `ui/src/career/words.ts` turns it into sentences. `match/drills.ts` and
`match/course.ts` hold the exercises. `packages/bots/src/careers.ts` plays whole careers without a screen, about
three seconds each.

## Life

`packages/core/src/life`: `LifeState` is a part of `CareerState`, and `career.life` is the class `Life` around it. The content
(`LifeData`: events, items, sponsors, news) is given to `Career` by the app, without words. Without it, as in many
tests, nothing happens apart from wages and relations.

- `life.ts`: actions (`act`), events (`answer`), shopping (`buy`, `sell`, `wear`, `moveTo`), debts (`rescue`), sponsors.
  `endWeek()` closes the books and lets relations drift, `startWeek()` brings the new event and offers.
- `money.ts`: `enter` is the only function that changes money. Every euro has a line, which `findFault` in `bots` checks.
- `people.ts`: traits, memories and what they do to a relation. `effects.ts`: the short notation for effects and conditions.
- `things.ts`: bonus, comfort and resale value of everything he owns. `sponsors.ts` and `stories.ts`: contracts and the news.

`career.tell(news)` announces what happened. The same call lets the papers write about it.

`packages/content/src/life` holds the content as JSON and `life.ts` reads it: `LIFE` is for the simulation, and `EVENT_WORDS`,
`ITEM_INFO`, `SPONSOR_INFO` and `STORY_WORDS` are for the screens in `packages/ui/src/life`. `life-schema.ts` describes the files
for the tests. [CONTENT_GUIDE.md](CONTENT_GUIDE.md) shows how to write an event or an item.
`packages/game/src/art/people.ts` and `room.ts` draw faces, clothes and the home, `letters.ts` the names on the boards.
`brush.ts` is the pen for pictures of 24 x 24 pixels: `icons.ts` has those of the menus (`<Picture name>` in the UI), `things.ts`
those of everything that can be bought. A new picture is a few lines of shapes there.

### The city and its games

`core/src/life/city.ts` lists the places and what can be done there. `Life.visit` uses an action, takes the money and applies the
effects, and `Life.finishGame` writes down results and pays medals. `core/src/fun` has one class for every small game: `step` moves it
by 1/120 s, `state` is plain data, and `result` ends it. `game/src/fun/FunStage.ts` connects rules, picture (`*-view.ts`), fingers and
sound, and `ui/src/city` holds the pages. `game/src/city` draws the map: `buildings.ts` the places, `themes.ts` the 12 looks.

`life/hobbies.ts` and `life/journeys.ts` are tables with a few small functions; `Life.practise` and `Life.travel` use them. What hobbies give
all the time is added in `Life.comfort` and at the end of a week. `Life.proposals` finds the ideas for the week: every one gets its luck
from the seed, the week and its name, so the list stays the same until something of it is done. `game/src/art/postcards.ts` has the
31 cards and the pictures of the hobbies.

## On the screen

`packages/game/src/moment`: `gestures.ts` turns fingers into commands and is unit tested,
`meet-path.ts` is the way of the big ball in the small game for balls from the air,
`MomentScene.ts` draws, `MomentGame.ts` connects both to the page. `packages/game/src/art` paints all
placeholder graphics in code. `@pk/game/moment` is loaded only when a moment starts, because it contains
Phaser.

`npm run dev`, then `/?moment=freeKick&seed=5` opens one kind of chance with a fixed seed.

### How to add a moment

1. Add the kind to `kinds.ts`, and its place and players to `layout.ts`.
2. Teach `strikeIntent` or `run` in `packages/bots/src/player.ts` to play it. Check the outcomes over many
   seeds, also with a player who does nothing.
3. Add `task.<kind>` to both languages and the kind to `ORDER` in `PracticeScreen.tsx`. Give it to positions in
   `matchday/plan.ts` and measure its `KIND_VALUE`.
4. Look at `npm run shots`, which includes every kind.

## Physics lab

`npm run dev`, then http://localhost:5173/lab.html. It draws the predicted path, the shadow and a side
view. `?shot=curl&at=0.75` freezes a moment. The page exists only in development and test builds.

## Checks

`npm run verify` runs all checks in parallel. `npm run gate -- M<n>` runs `gates/m0.ts` to
`gates/m<n>.ts`, each returning a list of `Check` values, and prints measured value against threshold.
Numbers come from `gates/thresholds.json`. The gate compares that file with all its earlier versions
and fails if any threshold was loosened. Results of the independent reviews are in `docs/reviews`.

## On a phone

`.github/workflows/phone.yml` runs for every push to `main`. It builds the app for Android with Capacitor (`capacitor.config.ts`,
`android/`) and puts a website together with `tools/site.ts`: the newest version in the root, older ones in `v/<commit>/`, the
APKs in `apk/`, and `versions.html`. Started by hand, it also runs the app in an emulator (`tools/emulator.sh`) and keeps pictures.

`packages/ui/src/app` holds what differs between a browser and the app: `offline.ts` (service worker), `back.ts` (back button) and
`files.ts` (giving a file to the person). `npm run icons` makes all icons from `public/icon.svg`. The commit that is played is shown
at the bottom of the title screen.

## How to add a screen

1. Create `packages/ui/src/screens/<Name>Screen.tsx` with a `data-screen` attribute.
2. Add its texts to `i18n/en.ts` and `i18n/sr.ts`.
3. Add it to `screens` in `tools/shots.ts` and test it with real touches in `tests/e2e`.

How to add an item, an event or a sponsor is described in [CONTENT_GUIDE.md](CONTENT_GUIDE.md).
