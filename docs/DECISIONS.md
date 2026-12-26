# Decisions

Newest last. Each entry: what, why, alternative.

1. **The repository is public.** The owner chose this instead of the private one in plan section 16.
   No secrets or personal data may ever be committed.
2. **Work happens locally and goes straight to `main`** after each finished unit, by the owner's
   instruction. Plan section 0.1 describes session branches for cloud work.
3. **Own elementary functions (`dmath`).** The language standard lets engines approximate `Math.sin`,
   `Math.exp` and others differently, which would break bit-for-bit results between Android and iOS.
   Alternative: fixed-point arithmetic, which is harder to read and tune.
4. **xoshiro128\*\* generator with labelled forks.** Fast with 32-bit integers, and its state is four
   numbers. Alternative: PCG, which needs 64-bit multiplication.
5. **TypeScript 6.0, not 7.** `typescript-eslint` 8.77 supports versions below 6.1. Revisit when it
   supports 7.
6. **No TypeScript runner.** Node 26 strips types itself, so tools run with plain `node`. This is why
   imports carry the `.ts` extension and enums are not used.
7. **WebKit determinism check only in CI.** It covers the iOS engine without another local download.
8. **All plan thresholds were recorded in M0**, so that later milestones are compared with the
   original numbers.
9. **Exceptions apply only to measured targets.** A line `- [exception] M2 <check>: <reason>` in
   `docs/BLOCKED.md` can excuse a missed target, never a failing test or commit rule.
10. **zod and Capacitor are not installed yet.** Each package is added in the milestone that first
    uses it, after its current documentation is read.
11. **System monospace font for now.** The licensed pixel font arrives with the final graphics.
12. **Placeholder bundle ID `com.pixelkarijera.game`.** The owner can change it in `app.config.ts`
    before the first store upload; after that it is permanent.
13. **Heights are measured at the centre of the ball**, which starts at 0.11 m. This reproduces the whole
    reference table in plan section 5.1. The drop test measures the underside.
14. **A ball that lands from the air rolls at once.** The plan describes sliding down to 5/7 of the
    speed for ground passes. After a bounce, the 0.8 speed factor already stands for that loss.
15. **Contacts are swept at every speed**, not only above 15 m/s. One rule is simpler and safer.
16. **The net returns only a tenth of its spring force.** With an ordinary damped spring, a 12 m/s goal
    bounced back out onto the pitch.
17. **Random test players stop at the net.** One of 10,000 shots failed because a player ran through the
    net at 8.5 m/s pushing the ball. Players cannot do that in the game, so the scenario was corrected
    and the check kept. 100,000 further shots passed.
18. **The drawn net wave is three times the real one**, which would be only 2-3 pixels.
19. **The pitch is shown at double size** (one art pixel is two logical pixels) unless the start and the
    goal do not fit together, as on short phones. At single size, figures and ball were too small.
20. **Height is drawn at 11.5 pixels per metre**, more than the 8 of the ground. It matches the
    24-pixel figures, so the bar is above the keeper's head and the height of the ball can be read.
21. **Holding the big ball shows the path, lifting the finger strikes.** The plan describes a single
    touch. The preview answers whether the ball will clear the wall. The 1.5 s limit stays.
22. **The run continues when the thumb lifts from the stick**, so that the thumb can reach the player.
23. **Bots meet goalkeepers of their own level** when conversion is measured. With one keeper for all,
    the targets for weak and top players could not hold together.
24. **Vertical error is 0.3 of the sideways error.** The plan gives only the error of direction.
25. **A keeper is unsighted for 0.3 s by a wall** and stands towards the side that it leaves open.
26. **Large boxes over the canvas are 95-97% opaque.** Chromium drops the part of a WebGL canvas under a
    fully opaque box, but mirrored, which leaves holes. `npm run shots` fails if it finds one.
27. **Practice instead of a career for now.** The Play button starts an endless series of chances.
