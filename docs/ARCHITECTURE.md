# Architecture

```
app.config.ts ──► ui ──► game ──► core
                   │       │       ▲
                   └───────┴► content
                         bots ─────┘
```

An arrow means "imports". `core` imports nothing, so bots can play thousands of matches in Node.

| Package   | Responsibility                                              | State    |
| --------- | ----------------------------------------------------------- | -------- |
| `core`    | physics, AI, match, world, career, life, economy, save      | physics  |
| `content` | items, events, sponsors and leagues as JSON, with schemas   | empty    |
| `game`    | Phaser scenes, input, camera, effects                       | lab only |
| `ui`      | Preact screens in a DOM layer above the canvas, translation | title    |
| `bots`    | automatic players and balance measurements                  | shots    |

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

## Physics lab

`npm run dev`, then http://localhost:5173/lab.html. It draws the predicted path, the shadow and a side
view. `?shot=curl&at=0.75` freezes a moment. The page exists only in development and test builds.

## Checks

`npm run verify` runs all checks in parallel. `npm run gate -- M<n>` runs `gates/m0.ts` to
`gates/m<n>.ts`, each returning a list of `Check` values, and prints measured value against threshold.
Numbers come from `gates/thresholds.json`. The gate compares that file with all its earlier versions
and fails if any threshold was loosened.

## How to add a screen

1. Create `packages/ui/src/screens/<Name>Screen.tsx` with a `data-screen` attribute.
2. Add its texts to `i18n/en.ts` and `i18n/sr.ts`.
3. Add it to `screens` in `tools/shots.ts` and test it with real touches in `tests/e2e`.

Guides for adding a moment, item and event are written when those systems exist (M3 and M7).
