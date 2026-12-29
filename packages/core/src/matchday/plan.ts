import { clamp, pow } from '../dmath.ts';
import type { MomentKind } from '../match/index.ts';
import type { Rng } from '../rng.ts';
import type { PlannedMoment, PlayablePosition } from './types.ts';

/** How often each position gets each kind of moment. Penalties come from fouls, not from here. */
export const KINDS_OF_POSITION: Readonly<
  Record<PlayablePosition, Partial<Record<MomentKind, number>>>
> = {
  striker: {
    getOpen: 1.7,
    beatOffside: 1.5,
    edgeShot: 1.5,
    oneTwo: 1.1,
    header: 0.9,
    finalPass: 0.8,
    volley: 0.7,
    counter: 0.7,
    oneOnOne: 0.6,
    rebound: 0.4,
    freeKick: 0.4,
    interception: 0.3,
  },
  winger: {
    cross: 1.6,
    wingRun: 1.5,
    getOpen: 1,
    beatOffside: 1,
    oneTwo: 1,
    edgeShot: 0.9,
    counter: 0.7,
    track: 0.7,
    finalPass: 0.6,
    oneOnOne: 0.4,
    corner: 0.4,
    volley: 0.3,
    header: 0.3,
    rebound: 0.2,
  },
  midfielder: {
    finalPass: 1.6,
    switchPlay: 1.4,
    interception: 1.3,
    edgeShot: 1.1,
    oneTwo: 1,
    getOpen: 1,
    slideTackle: 0.7,
    corner: 0.6,
    freeKick: 0.5,
    counter: 0.5,
    track: 0.4,
    volley: 0.2,
    header: 0.2,
  },
  fullBack: {
    slideTackle: 1.3,
    track: 1.2,
    interception: 1.1,
    cross: 1,
    wingRun: 0.9,
    clearance: 0.8,
    switchPlay: 0.6,
    block: 0.6,
    oneTwo: 0.4,
  },
  centreBack: {
    clearance: 1.4,
    block: 1.3,
    slideTackle: 1.3,
    interception: 1.2,
    track: 1.2,
    switchPlay: 0.7,
    header: 0.3,
  },
};

/** Limits of plan section 7.2. */
const FEWEST_MOMENTS = 3;
export const MOST_MOMENTS = 9;

/** Plan section 7.2. `share` is the part of the match that he plays. */
export function countMoments(
  form: number,
  trust: number,
  share: number,
  rng: Rng,
  mates = 0.5,
): number {
  const full = clamp(
    Math.round(4 + 2.5 * form + 1.5 * trust + 1.2 * (mates - 0.5) + rng.normal(0, 0.8)),
    FEWEST_MOMENTS,
    MOST_MOMENTS,
  );
  return Math.max(1, Math.round(full * share));
}

/** Moments between two ticks, spread over the time and varied. */
export function planMoments(
  position: PlayablePosition,
  count: number,
  from: number,
  to: number,
  rng: Rng,
): PlannedMoment[] {
  const weights = KINDS_OF_POSITION[position];
  const kinds = Object.keys(weights) as MomentKind[];
  const used = new Map<MomentKind, number>();
  const slot = (to - from) / count;
  const plan: PlannedMoment[] = [];
  for (let i = 0; i < count; i++) {
    const last = plan.at(-1);
    // Everything seen once becomes less likely, and nothing comes twice in a row.
    const chances = kinds.map((kind) =>
      kind === last?.kind ? 0 : (weights[kind] ?? 0) * pow(0.3, used.get(kind) ?? 0),
    );
    const kind = kinds[rng.weighted(chances)] ?? 'getOpen';
    used.set(kind, (used.get(kind) ?? 0) + 1);
    const tick = Math.round(from + slot * (i + rng.range(0.15, 0.85)));
    plan.push({
      tick: clamp(Math.max(tick, (last?.tick ?? from) + 2), from + 1, to),
      kind,
      seed: rng.uint32(),
    });
  }
  return plan;
}
