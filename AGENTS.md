# Agent and contributor rules

`GAME_PLAN.md` is the specification. Its section 0 takes priority over everything else in it.
Deviations are recorded in `docs/DECISIONS.md`.

## Before starting

Read `docs/PROGRESS.md` and the plan section for the current milestone. Work through the
milestones in order. One is finished only when `npm run gate -- M<n>` prints `PASS` or
`PASS_WITH_EXCEPTIONS`.

## Structure

- `app.config.ts`: name, bundle ID, icon. Defined nowhere else.
- `packages/core`: simulation. Pure TypeScript, deterministic, no other packages.
- `packages/content`: JSON content and schemas.
- `packages/game`: Phaser scenes, input, camera, effects.
  `packages/game/lab` is a development page only.
- `packages/ui`: Preact screens and translations.
- `packages/bots`: bots and balance measurements.
- `tools`: commands and generators. `gates`: thresholds and one script per milestone.
- `tests/unit` (Vitest), `tests/e2e` (Playwright), `tests/golden.json` (recorded hashes).

## Rules

- In `core`, use `Rng` for randomness, `dmath` for trigonometry, powers and logarithms, and step
  counts for time. Lint rejects the alternatives.
- A changed hash in `tests/golden.json` means the simulation changed. Update it only on purpose
  and say why in the commit.
- Run `npm run verify` before every commit. After a visual change also run `npm run shots`
  and look at the pictures.
- Every visible text goes through `packages/ui/src/i18n`, in both languages.
- New screens are added to `tools/shots.ts`.
- Never lower a threshold, skip or delete a test, or tune a bot just to pass a gate. After three
  different approaches, document the best result in `docs/BLOCKED.md` and continue.
- Check the current version and documentation of a package before installing it. Pin exact versions.
- Update `docs/PROGRESS.md` at the end of every unit of work, and other docs together with the code.
- No real club, player, sponsor, brand or competition names. Record outside assets and their
  license in `docs/LICENSES.md`.

## Git

- Code, comments, file names and commit messages are in English. Use Conventional Commits.
- Commit and push to `main` after every finished unit of work that passes its tests. The owner
  approved this; do not ask each time.
- Never force push. Never leave `main` broken.
- No AI attribution anywhere: no `Co-Authored-By`, "Generated with", session links or tool
  signatures in commits, PRs, comments or docs.
- Commits use the repository owner's identity from the local git config.
- Never commit secrets, signing keys or `.env` files.
- Do not create `CLAUDE.md`; this file replaces it.
