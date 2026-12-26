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
10. **Phaser, zod and Capacitor are not installed yet.** Each is added in the milestone that first
    uses it, after its current documentation is read.
11. **System monospace font for now.** The licensed pixel font arrives with the final graphics.
12. **Placeholder bundle ID `com.pixelkarijera.game`.** The owner can change it in `app.config.ts`
    before the first store upload; after that it is permanent.
