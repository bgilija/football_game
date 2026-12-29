import type { Side } from '../ai/player.ts';

export type MomentGroup = 'attack' | 'creation' | 'setPiece' | 'defence' | 'movement' | 'training';

/**
 * What the played person has to achieve.
 * score: a goal. feed: a teammate gets the ball in a good place. receive: get the ball.
 * advance: carry the ball to the goal line. stop: win the ball or spoil the attack.
 * clear: get the ball away from the own goal. drill: an exercise without opponents.
 */
export type Objective = 'score' | 'feed' | 'receive' | 'advance' | 'stop' | 'clear' | 'drill';

interface KindInfo {
  readonly group: MomentGroup;
  readonly side: Side;
  readonly objective: Objective;
  /** Nothing moves before the kick. */
  readonly setPiece: boolean;
  /** Seconds of play before the chance is gone. */
  readonly seconds: number;
  /** The ball comes loose and may be struck without control. */
  readonly firstTime: boolean;
  /**
   * The ball drops from the air to the played person, who has to stand where it comes down.
   * Height at which it is met, metres, or null.
   */
  readonly meetAt: number | null;
}

const kind = (
  group: MomentGroup,
  objective: Objective,
  options: Partial<Omit<KindInfo, 'group' | 'objective' | 'side'>> = {},
): KindInfo => ({
  group,
  objective,
  side: group === 'defence' ? 'defence' : 'attack',
  setPiece: false,
  seconds: 8,
  firstTime: false,
  meetAt: null,
  ...options,
});

/** All kinds of moments from plan section 4.2, and the exercises of section 9.3. */
export const MOMENT_KINDS = {
  oneOnOne: kind('attack', 'score'),
  edgeShot: kind('attack', 'score', { seconds: 6 }),
  volley: kind('attack', 'score', { meetAt: 0.75, seconds: 5 }),
  header: kind('attack', 'score', { meetAt: 1.9, seconds: 5 }),
  rebound: kind('attack', 'score', { firstTime: true, seconds: 5 }),
  finalPass: kind('creation', 'feed'),
  cross: kind('creation', 'feed'),
  switchPlay: kind('creation', 'feed'),
  oneTwo: kind('creation', 'receive'),
  counter: kind('creation', 'score', { seconds: 9 }),
  penalty: kind('setPiece', 'score', { setPiece: true }),
  freeKick: kind('setPiece', 'score', { setPiece: true }),
  corner: kind('setPiece', 'feed', { setPiece: true }),
  interception: kind('defence', 'stop', { seconds: 14 }),
  slideTackle: kind('defence', 'stop', { seconds: 14 }),
  block: kind('defence', 'stop', { seconds: 14 }),
  track: kind('defence', 'stop', { seconds: 14 }),
  clearance: kind('defence', 'clear', { meetAt: 1.2, seconds: 8 }),
  getOpen: kind('movement', 'receive'),
  beatOffside: kind('movement', 'receive'),
  wingRun: kind('movement', 'advance'),
  targets: kind('training', 'drill', { setPiece: true }),
  slalom: kind('training', 'drill', { seconds: 12 }),
  gates: kind('training', 'drill', { seconds: 7 }),
} as const satisfies Record<string, KindInfo>;

export type MomentKind = keyof typeof MOMENT_KINDS;

/** Kinds that happen in a match. */
export const ALL_KINDS = (Object.keys(MOMENT_KINDS) as MomentKind[]).filter(
  (each) => MOMENT_KINDS[each].group !== 'training',
);

export type Outcome =
  // Good ends
  | 'goal'
  | 'assist'
  | 'chance'
  | 'completed'
  | 'received'
  | 'through'
  | 'fouled'
  | 'won'
  | 'block'
  | 'cleared'
  | 'stopped'
  // Bad ends
  | 'saved'
  | 'post'
  | 'bar'
  | 'wide'
  | 'over'
  | 'blocked'
  | 'short'
  | 'tackled'
  | 'smothered'
  | 'late'
  | 'intercepted'
  | 'out'
  | 'offside'
  | 'missed'
  | 'foul'
  | 'escaped'
  | 'conceded';

const SUCCESSES: ReadonlySet<Outcome> = new Set<Outcome>([
  'goal',
  'assist',
  'chance',
  'completed',
  'received',
  'through',
  'fouled',
  'won',
  'block',
  'cleared',
  'stopped',
]);

/** Whether an end is a success for the played person. */
export function isSuccess(outcome: Outcome): boolean {
  return SUCCESSES.has(outcome);
}
