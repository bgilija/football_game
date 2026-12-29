# Licenses

## Shipped with the game

| What                                                        | Source                                                         | License                                   |
| ----------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------- |
| Phaser 4                                                    | https://github.com/phaserjs/phaser                             | MIT                                       |
| Preact                                                      | https://github.com/preactjs/preact                             | MIT                                       |
| Algorithms and constants in `core/dmath.ts`                 | fdlibm, https://www.netlib.org/fdlibm/                         | Sun Microsystems permissive notice, below |
| xoshiro128** algorithm in `core/rng.ts`                     | https://prng.di.unimi.it/                                      | public domain (CC0)                       |
| Font Jersey 15, https://github.com/scfried/soft-type-jersey | npm `@fontsource/jersey-15`                                    | SIL Open Font License 1.1                 |
| All sprites, stadium and sounds                             | made by code in this repository                                | own work                                  |
| `public/icon.svg`                                           | drawn for this project                                         | own work                                  |
| Cities in `content/src/world.json`                          | Natural Earth, https://www.naturalearthdata.com, and own lists | public domain, own work                   |
| Capacitor with its plugins App, Filesystem and Share        | https://github.com/ionic-team/capacitor                        | MIT                                       |
| zod                                                         | https://github.com/colinhacks/zod                              | MIT                                       |
| Club names and surnames in `content`                        | clubs invented, surnames are common                            | own work                                  |

> Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved. Developed at SunSoft, a Sun
> Microsystems, Inc. business. Permission to use, copy, modify, and distribute this software is
> freely granted, provided that this notice is preserved.

## Development only

Real club names in `tests/data` come from https://github.com/openfootball/clubs (CC0) and famous players from
Wikidata (CC0). They only keep such names out of the game and are not part of it.

TypeScript, Playwright (Apache-2.0); Vite, Vitest, ESLint, typescript-eslint, Prettier, fast-check,
globals and `@preact/preset-vite` (MIT). They are not part of the game package.
