import { clamp } from '../dmath.ts';
import type { Rng } from '../rng.ts';
import type { PlayablePosition, Position, SquadPlayer } from '../matchday/index.ts';
import type { Person } from '../world/people.ts';
import type { Status } from './types.ts';

/** Places in the first eleven for every position. */
const PLACES: Readonly<Record<PlayablePosition, number>> = {
  striker: 1,
  winger: 2,
  midfielder: 3,
  fullBack: 2,
  centreBack: 2,
};

/** Shirts that nobody in a squad of the world wears. */
export const MY_NUMBERS: Readonly<Record<PlayablePosition, number>> = {
  striker: 29,
  winger: 27,
  midfielder: 28,
  fullBack: 22,
  centreBack: 24,
};

/** What a promise in the contract is worth in the eyes of the coach. */
const PROMISE: Readonly<Record<Status, number>> = {
  youth: 0,
  reserve: 0,
  rotation: 1.5,
  starter: 3,
  star: 4,
};

/** Oldest age at which somebody may play for the youth side. */
export const YOUTH_AGE = 20;

/** Skill of the weakest starter in a position. */
export function rivalSkill(squad: readonly Person[], position: PlayablePosition): number {
  const skills = squad
    .filter((person) => person.position === position)
    .map(({ skill }) => skill)
    .sort((a, b) => b - a);
  return skills[PLACES[position] - 1] ?? skills.at(-1) ?? 50;
}

/** Place in the team, from ability, trust and the rivals for the position. */
export function statusFor(
  squad: readonly Person[],
  position: PlayablePosition,
  ability: number,
  trust: number,
  promised: Status,
  age: number,
): Status {
  const lead = ability + (trust - 50) * 0.12 + PROMISE[promised] - rivalSkill(squad, position);
  if (lead >= 6 && trust >= 60) return 'star';
  if (lead >= 0) return 'starter';
  if (lead >= -4.5) return 'rotation';
  if (lead >= -10 || age > YOUTH_AGE) return 'reserve';
  return 'youth';
}

export type SquadRole = 'start' | 'bench' | 'out';

const CHANCES: Readonly<Record<Status, readonly [start: number, bench: number]>> = {
  star: [0.98, 0.02],
  starter: [0.92, 0.08],
  rotation: [0.45, 0.5],
  reserve: [0.08, 0.5],
  youth: [0, 0],
};

/** What the coach does with him in one match. */
export function chooseRole(status: Status, energy: number, cup: boolean, rng: Rng): SquadRole {
  const [start, bench] = CHANCES[status];
  // Cups are for those who play less, and tired men sit on the bench.
  const extra = cup && status === 'rotation' ? 0.25 : cup && status === 'reserve' ? 0.2 : 0;
  const tired = energy < 35 ? 0.15 : 1;
  const roll = rng.float();
  const starts = (start + extra) * tired;
  if (roll < starts) return 'start';
  return roll < start + extra + bench ? 'bench' : 'out';
}

/**
 * The squad with him in it. He takes the place of the weakest man of his position, who moves
 * to the bench, and the last man of the bench stays at home.
 */
export function withMe(
  squad: readonly SquadPlayer[],
  me: { readonly number: number; readonly position: PlayablePosition; readonly skill: number },
  role: 'start' | 'bench',
): SquadPlayer[] {
  const weakest = (players: readonly SquadPlayer[], position: Position): SquadPlayer | undefined =>
    players.filter((player) => player.position === position).sort((a, b) => a.skill - b.skill)[0];
  const mine: SquadPlayer = { ...me, skill: Math.round(clamp(me.skill, 1, 99)) };
  const starters = squad.slice(0, 11);
  const bench = squad.slice(11);
  const spare = weakest(bench, me.position) ?? bench.at(-1);
  const seats = bench.filter((player) => player !== spare);
  if (role === 'bench') return [...starters, ...seats, mine];
  const out = weakest(starters, me.position);
  return [
    ...starters.map((player) => (player === out ? mine : player)),
    ...seats,
    ...(out ? [out] : []),
  ];
}
