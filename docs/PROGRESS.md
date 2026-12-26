# Progress

**Current milestone:** M0 is implemented. M1 (ball physics) is next.

| Milestone | State                                          |
| --------- | ---------------------------------------------- |
| M0        | implemented, confirm with `npm run gate -- M0` |
| M1–M14    | not started                                    |

## Next step

M1, plan sections 5 and 5.1: ball physics in `packages/core/src/physics`, the reference table as tests,
10,000 random shots, and a test scene that draws the trajectory. Put the checks in `gates/m1.ts` and use
`measure()` with the `physics.*` thresholds.

## Known bugs

None.

## Notes

- Before the first Phaser scene, read the `skills/` folder in the official Phaser repository.
- `npm run verify` and `npm run shots` both build into `dist/`, so do not run them at the same time.
