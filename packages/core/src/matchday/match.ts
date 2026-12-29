import { clamp } from '../dmath.ts';
import type { MomentSetup, Moment } from '../match/index.ts';
import { GOAL_LINE } from '../physics/index.ts';
import { Rng } from '../rng.ts';
import { drawChance, expectedGoals, MEAN_XG } from './chances.ts';
import { countMoments, MOST_MOMENTS, planMoments } from './plan.ts';
import { clampRating, KIND_VALUE, ratingChange } from './rating.ts';
import type {
  MatchEvent,
  MatchSetup,
  MatchState,
  Miss,
  MomentSummary,
  MyMatch,
  PlannedMoment,
  Position,
  SquadPlayer,
  TeamSide,
  TeamState,
} from './types.ts';

const HALF = 45;
const MOST_SUBSTITUTIONS = 5;
/** Yellow cards of a team per match that have nothing to do with the played person. */
const YELLOWS = 1.8;
const STRAIGHT_REDS = 0.05;
const INJURIES = 0.12;
/** Share of the chances that are penalties. */
const PENALTIES = 0.011;
const PENALTY_XG = 0.76;
const CHANCE_XG = (1 - PENALTIES) * MEAN_XG + PENALTIES * PENALTY_XG;
/** A team with a man less scores less and concedes more. */
const RED_ATTACK = 0.72;
const RED_DEFENCE = 1.3;
/** Shares of the goals of a team that belong to the played person, plan section 7.2. */
const SHARE: Readonly<Record<Position, number>> = {
  striker: 0.35,
  winger: 0.35,
  midfielder: 0.25,
  fullBack: 0.12,
  centreBack: 0.12,
  keeper: 0,
};
/** However many moments he gets, his team keeps some chances of its own. */
const MOST_SHARE = 0.6;
const SCORERS: Readonly<Record<Position, number>> = {
  striker: 5,
  winger: 3,
  midfielder: 2,
  fullBack: 0.6,
  centreBack: 0.7,
  keeper: 0,
};
const BOOKED: Readonly<Record<Position, number>> = {
  striker: 0.7,
  winger: 0.7,
  midfielder: 1.4,
  fullBack: 1.2,
  centreBack: 1.3,
  keeper: 0.15,
};
/** Energy that one moment costs on top of the running in between. */
const MOMENT_COST = 0.015;
const MOMENTS_BEFORE_CHANGE = 3;

const other = (side: TeamSide): TeamSide => (side === 0 ? 1 : 0);

export function teamStrength(players: readonly SquadPlayer[]): number {
  return players.reduce((sum, { skill }) => sum + skill, 0) / Math.max(1, players.length);
}

/** Playing time as it is announced: 45+2 is minute 45 with 2 added. */
export function clockOf(
  tick: number,
  stoppage: readonly [number, number],
): { readonly minute: number; readonly added: number } {
  const first = HALF + stoppage[0];
  if (tick <= HALF) return { minute: tick, added: 0 };
  if (tick <= first) return { minute: HALF, added: tick - HALF };
  const minute = tick - stoppage[0];
  return minute <= 2 * HALF ? { minute, added: 0 } : { minute: 2 * HALF, added: minute - 2 * HALF };
}

/** Energy lost in a minute, plan section 9.1. */
export function fatigue(stamina: number): number {
  return (0.7 - 0.0065 * stamina) / 90;
}

/** Energy that is left after some minutes and moments, 0-1. */
export function matchEnergy(
  start: number,
  stamina: number,
  minutes: number,
  moments: number,
): number {
  return clamp(start - minutes * fatigue(stamina) - moments * MOMENT_COST, 0, 1);
}

/** What a finished moment means for the match. */
export function summarise(moment: Moment): MomentSummary {
  const { outcome, me, ball } = moment.state;
  if (!outcome) throw new Error('the moment is not finished');
  const place = outcome === 'fouled' ? me : outcome === 'foul' ? ball : null;
  return {
    kind: moment.setup.kind,
    outcome,
    foulAt: place && { distance: GOAL_LINE - place.x, side: place.y },
  };
}

/**
 * A whole match, minute by minute. `advance` plays one minute. When the played person gets a
 * chance, `state.request` is set, and `resolve` has to be called with what he made of it.
 */
export class Match {
  readonly setup: MatchSetup;
  readonly state: MatchState;
  readonly #players: readonly [ReadonlyMap<number, SquadPlayer>, ReadonlyMap<number, SquadPlayer>];
  /** Expected goals before anything has happened. */
  readonly #expected: readonly [number, number];
  #rng: Rng;

  constructor(setup: MatchSetup, state: MatchState = createState(setup)) {
    this.setup = setup;
    this.state = state;
    const byNumber = (side: TeamSide): ReadonlyMap<number, SquadPlayer> =>
      new Map(setup.squads[side].map((player) => [player.number, player]));
    this.#players = [byNumber(0), byNumber(1)];
    this.#expected = startingGoals(setup);
    this.#rng = Rng.fromState(state.rng);
  }

  /** Last tick of the match. */
  get lastTick(): number {
    const [first, second] = this.state.stoppage;
    return 2 * HALF + first + second;
  }

  get #halfTick(): number {
    return HALF + this.state.stoppage[0];
  }

  player(side: TeamSide, number: number): SquadPlayer {
    const player = this.#players[side].get(number);
    if (!player) throw new Error(`no player ${number}`);
    return player;
  }

  /** Plays one minute and returns what happened in it. */
  advance(): MatchEvent[] {
    const s = this.state;
    if (s.request) throw new Error('a moment has to be played first');
    const before = s.events.length;
    switch (s.stage) {
      case 'before':
        s.stage = 'playing';
        this.#add({ type: 'kickoff' });
        break;
      case 'halftime':
        s.stage = 'playing';
        break;
      case 'playing':
        this.#playMinute();
        break;
      case 'over':
        break;
    }
    s.rng = this.#rng.state();
    return s.events.slice(before);
  }

  /** The setup of a planned moment. The same call gives the same setup at any time before it. */
  momentSetup(planned: PlannedMoment): MomentSetup {
    const { me, squads, surface, windX, windY, penaltyHistory } = this.setup;
    if (!me || !this.state.me) throw new Error('nobody plays this match');
    const rivals = squads[other(me.side)].slice(0, 11);
    const mates = squads[me.side].slice(0, 11);
    const keeper = (team: readonly SquadPlayer[]): number =>
      team.find(({ position }) => position === 'keeper')?.skill ?? 50;
    const field = (team: readonly SquadPlayer[]): number =>
      Math.round(teamStrength(team.filter(({ position }) => position !== 'keeper')));
    const defends = KIND_VALUE[planned.kind].conceded > 0;
    return {
      kind: planned.kind,
      seed: planned.seed,
      luck: planned.seed,
      attributes: me.attributes,
      foot: me.foot,
      energy: Math.round(this.#energyAt(planned.tick) * 100) / 100,
      keeperSkill: keeper(defends ? mates : rivals),
      defenderSkill: field(rivals),
      // Friends pass earlier and better.
      teamSkill: field(mates) + Math.round(((me.mates ?? 0.5) - 0.5) * 12),
      surface,
      windX,
      windY,
      penaltyHistory,
    };
  }

  /** The moment that will probably come next, so that it can be prepared in time. */
  get upcoming(): PlannedMoment | null {
    return this.state.request ?? this.state.me?.plan[0] ?? null;
  }

  /**
   * Tells the match how the requested moment ended. Its kind may differ from the request, when
   * there was no fair chance in the one that was planned.
   */
  resolve(summary: MomentSummary): MatchEvent[] {
    const s = this.state;
    const { me } = s;
    const person = this.setup.me;
    if (!s.request || !me || !person) throw new Error('no moment was requested');
    const before = s.events.length;
    s.request = null;
    me.moments++;
    me.energy = Math.max(0, me.energy - MOMENT_COST);
    me.rating = clampRating(me.rating + ratingChange(summary.kind, summary.outcome));
    this.#add({ type: 'moment', kind: summary.kind, outcome: summary.outcome });
    this.#applyOutcome(summary, person.side, person.number, me);
    s.rng = this.#rng.state();
    return s.events.slice(before);
  }

  // Minutes ---------------------------------------------------------------------------

  #add(event: DistributiveOmit<MatchEvent, 'tick'>): void {
    this.state.events.push({ tick: this.state.tick, ...event } as MatchEvent);
  }

  #playMinute(): void {
    const s = this.state;
    const rng = this.#rng;
    s.tick++;
    const [strongHome, strongAway] = this.#balance();
    const share = strongHome / (strongHome + strongAway);
    const [home, away] = this.#rates();
    s.teams[rng.chance(0.5 + (share - 0.5) * 0.7) ? 0 : 1].stats.possession++;
    this.#enterMe();
    for (const side of [0, 1] as const) this.#manage(side);
    for (const side of [0, 1] as const) this.#discipline(side);
    for (const side of [0, 1] as const) {
      if (!rng.chance((side === 0 ? home : away) / this.lastTick / CHANCE_XG)) continue;
      if (rng.chance(PENALTIES)) {
        s.teams[other(side)].stats.fouls++;
        this.#chance(side, PENALTY_XG, false, true);
      } else this.#chance(side, drawChance(rng), false);
    }
    this.#tire();
    const { me } = s;
    const next = me?.plan[0];
    if (me?.onPitch && next && next.tick <= s.tick) {
      me.plan.shift();
      s.request = next;
    }
    this.#closeHalf();
  }

  /** Half time and full time come only after a moment in the last minute has been played. */
  #closeHalf(): void {
    const s = this.state;
    if (s.request) return;
    if (s.tick === this.#halfTick) {
      s.stage = 'halftime';
      this.#add({ type: 'halftime' });
    } else if (s.tick >= this.lastTick) {
      s.stage = 'over';
      this.#finalRating();
      this.#add({ type: 'fulltime' });
    }
  }

  /** Expected goals per match with the men who are left, before his share is taken out. */
  #balance(): [number, number] {
    const s = this.state;
    const [homeOut, awayOut] = [s.teams[0].sentOff.length, s.teams[1].sentOff.length];
    const men = (own: number, theirs: number): number =>
      power(RED_ATTACK, own) * power(RED_DEFENCE, theirs);
    return [this.#expected[0] * men(homeOut, awayOut), this.#expected[1] * men(awayOut, homeOut)];
  }

  /** Expected goals per match that the minutes between his moments bring. */
  #rates(): [number, number] {
    let [home, away] = this.#balance();
    const { me } = this.state;
    const person = this.setup.me;
    if (me?.onPitch && person) {
      // His moments give these goals back.
      const mine = 1 - me.attackShare;
      const theirs = 1 - me.defenceShare;
      home *= person.side === 0 ? mine : theirs;
      away *= person.side === 0 ? theirs : mine;
    }
    return [home, away];
  }

  #chance(side: TeamSide, xg: number, assistByMe: boolean, penalty = false): boolean {
    const s = this.state;
    const rng = this.#rng;
    const { stats } = s.teams[side];
    stats.shots++;
    stats.xg += xg;
    const player = this.#pick(side, SCORERS);
    if (rng.chance(xg)) {
      const helper = !penalty && rng.chance(0.7) ? this.#pick(side, SCORERS, player) : null;
      const mine = this.setup.me?.number ?? null;
      this.#goal(side, player, assistByMe ? mine : helper, penalty);
      return true;
    }
    const miss = (['saved', 'wide', 'blocked', 'post'] as const satisfies readonly Miss[])[
      rng.weighted(penalty ? [7, 2, 0, 1] : [36, 38, 21, 5])
    ];
    if (miss === 'saved') stats.onTarget++;
    this.#add({ type: 'chance', side, player, miss: miss ?? 'wide', xg });
    return false;
  }

  #goal(side: TeamSide, scorer: number, assist: number | null, penalty = false): void {
    const s = this.state;
    s.score[side]++;
    s.teams[side].stats.onTarget++;
    const { me } = s;
    const person = this.setup.me;
    if (me?.onPitch && person) {
      const wins = person.side === side;
      if (wins && scorer === person.number) me.goals++;
      else if (wins && assist === person.number) me.assists++;
      else if (wins) me.rating = clampRating(me.rating + 0.08);
      else {
        const guards = person.position === 'centreBack' || person.position === 'fullBack';
        me.rating = clampRating(me.rating - (guards ? 0.2 : 0.08));
      }
    }
    this.#add({ type: 'goal', side, scorer, assist, penalty });
  }

  /** Somebody of a team who is on the pitch, never the played person. */
  #pick(
    side: TeamSide,
    weights: Readonly<Record<Position, number>>,
    except: number | null = null,
  ): number {
    const mine = this.setup.me?.side === side ? this.setup.me.number : null;
    const { on } = this.state.teams[side];
    const chances = on.map((number) =>
      number === mine || number === except ? 0 : weights[this.player(side, number).position],
    );
    return on[this.#rng.weighted(chances)] ?? on[0] ?? 0;
  }

  // People ----------------------------------------------------------------------------

  #discipline(side: TeamSide): void {
    const s = this.state;
    const rng = this.#rng;
    const { stats } = s.teams[side];
    if (rng.chance(0.12)) stats.fouls++;
    if (rng.chance(YELLOWS / this.lastTick)) this.#book(side, this.#pick(side, BOOKED));
    if (rng.chance(STRAIGHT_REDS / this.lastTick))
      this.#sendOff(side, this.#pick(side, BOOKED), 'red');
  }

  #book(side: TeamSide, number: number): void {
    const team = this.state.teams[side];
    if (team.booked.includes(number)) this.#sendOff(side, number, 'secondYellow');
    else {
      team.booked.push(number);
      this.#add({ type: 'yellow', side, player: number });
    }
  }

  #sendOff(side: TeamSide, number: number, type: 'secondYellow' | 'red'): void {
    const team = this.state.teams[side];
    // Nobody plays with fewer than seven, and a second red card is rare enough to ignore.
    if (team.on.length <= 9) return;
    team.on = team.on.filter((each) => each !== number);
    team.sentOff.push(number);
    this.#add({ type, side, player: number });
    if (this.#isMe(side, number)) this.#leave();
  }

  #isMe(side: TeamSide, number: number): boolean {
    return this.setup.me?.side === side && this.setup.me.number === number;
  }

  /** The played person is off the pitch for good. */
  #leave(): void {
    const { me } = this.state;
    if (!me) return;
    me.onPitch = false;
    me.plan = [];
  }

  /** Injuries and the changes of the coach. */
  #manage(side: TeamSide): void {
    const s = this.state;
    const rng = this.#rng;
    const team = s.teams[side];
    if (rng.chance(INJURIES / this.lastTick)) {
      this.#substitute(side, this.#pick(side, BOOKED), true);
    }
    if (team.changes[0] !== undefined && team.changes[0] <= s.tick) {
      team.changes.shift();
      const out = team.on.filter(
        (number) => !this.#isMe(side, number) && this.player(side, number).position !== 'keeper',
      );
      // Whoever came on stays on.
      const starters = out.filter((number) => !this.#cameOn(side, number));
      if (starters.length > 0) this.#substitute(side, rng.pick(starters), false);
    }
    if (this.setup.me?.side === side) this.#judgeMe(side);
  }

  #cameOn(side: TeamSide, number: number): boolean {
    return this.state.events.some(
      (event) => event.type === 'substitution' && event.side === side && event.on === number,
    );
  }

  /** The best man on the bench for the position, never the played person. */
  #substitute(side: TeamSide, off: number, injury: boolean): boolean {
    const team = this.state.teams[side];
    if (team.substitutions >= MOST_SUBSTITUTIONS || !team.on.includes(off)) return false;
    const { position } = this.player(side, off);
    const fits = (number: number): number => {
      const player = this.player(side, number);
      return (player.position === position ? 100 : 0) + player.skill;
    };
    const [on] = team.bench
      .filter((number) => !this.#isMe(side, number))
      .filter(
        (number) => (this.player(side, number).position === 'keeper') === (position === 'keeper'),
      )
      .sort((a, b) => fits(b) - fits(a));
    if (on === undefined) return false;
    this.#change(side, on, off, injury);
    return true;
  }

  #change(side: TeamSide, on: number, off: number, injury: boolean): void {
    const team = this.state.teams[side];
    team.on = team.on.map((number) => (number === off ? on : number));
    team.bench = team.bench.filter((number) => number !== on);
    team.substitutions++;
    this.#add({ type: 'substitution', side, on, off, injury });
    if (this.#isMe(side, off)) this.#leave();
  }

  /** A played person who sits on the bench comes on for somebody of his position. */
  #enterMe(): void {
    const s = this.state;
    const { me } = s;
    const person = this.setup.me;
    if (!me || !person || me.entersAt === null || s.tick < me.entersAt) return;
    me.entersAt = null;
    const { on } = s.teams[person.side];
    const position = (number: number): Position => this.player(person.side, number).position;
    const off =
      on.find((number) => position(number) === person.position) ??
      on.find((number) => position(number) !== 'keeper');
    if (off === undefined) return;
    this.#change(person.side, person.number, off, false);
    me.onPitch = true;
  }

  /** Whether the coach takes the played person off. He is patient with a good one. */
  #judgeMe(side: TeamSide): void {
    const s = this.state;
    const { me } = s;
    const person = this.setup.me;
    if (!me?.onPitch || !person || me.moments < MOMENTS_BEFORE_CHANGE) return;
    if (clockOf(s.tick, s.stoppage).minute < 60) return;
    const booked = s.teams[side].booked.includes(person.number);
    const lead = s.score[side] - s.score[other(side)];
    const wish =
      clamp((5.8 - me.rating) * 0.03, 0, 0.08) +
      clamp((0.5 - me.energy) * 0.3, 0, 0.08) +
      (booked ? 0.006 : 0) +
      (lead >= 3 ? 0.015 : 0);
    if (this.#rng.chance(wish)) this.#substitute(side, person.number, false);
  }

  #tire(): void {
    const { me } = this.state;
    if (!me?.onPitch) return;
    me.played++;
    me.energy = Math.max(0, me.energy - this.#fatigue);
  }

  get #fatigue(): number {
    return fatigue(this.setup.me?.attributes.stamina ?? 50);
  }

  /** Energy at a coming tick. Counts the moments in between, so it does not change later. */
  #energyAt(tick: number): number {
    const { me, tick: now } = this.state;
    if (!me) return 1;
    const start = me.entersAt === null ? now : Math.max(now, me.entersAt - 1);
    const between = me.plan.filter((planned) => planned.tick < tick).length;
    return clamp(me.energy - (tick - start) * this.#fatigue - between * MOMENT_COST, 0, 1);
  }

  // Moments ---------------------------------------------------------------------------

  #applyOutcome(summary: MomentSummary, mine: TeamSide, number: number, me: MyMatch): void {
    const theirs = other(mine);
    const rng = this.#rng;
    const { outcome, kind, foulAt } = summary;
    const { stats } = this.state.teams[mine];
    const shot = (xg: number, onTarget: boolean): void => {
      stats.shots++;
      stats.xg += xg;
      if (onTarget) stats.onTarget++;
    };
    switch (outcome) {
      case 'goal':
        shot(KIND_VALUE[kind].goals, false);
        this.#goal(mine, number, null, kind === 'penalty');
        break;
      case 'assist':
        shot(0.4, false);
        this.#goal(mine, this.#pick(mine, SCORERS), number);
        break;
      case 'saved':
        shot(KIND_VALUE[kind].goals, true);
        break;
      case 'post':
      case 'bar':
      case 'wide':
      case 'over':
      case 'blocked':
      case 'chance':
        shot(0.25, false);
        break;
      case 'received':
      case 'through':
      case 'completed':
        // The attack goes on without him for a moment, and he started it.
        this.#chance(mine, outcome === 'through' ? 0.2 : outcome === 'received' ? 0.16 : 0.1, true);
        break;
      case 'conceded':
        this.#goalAgainst(theirs);
        break;
      case 'escaped':
        this.#chance(theirs, 0.22, false);
        break;
      case 'foul':
        this.#punishFoul(mine, number, foulAt);
        break;
      case 'fouled':
        this.state.teams[theirs].stats.fouls++;
        if (rng.chance(0.35)) this.#book(theirs, this.#pick(theirs, BOOKED));
        this.#awardSetPiece(foulAt, me);
        break;
      default:
        break;
    }
    if (!this.state.request) this.#closeHalf();
  }

  #goalAgainst(side: TeamSide): void {
    const { stats } = this.state.teams[side];
    stats.shots++;
    stats.xg += 0.3;
    this.#goal(side, this.#pick(side, SCORERS), null);
  }

  /** Card and set piece after a foul of the played person. */
  #punishFoul(mine: TeamSide, number: number, at: MomentSummary['foulAt']): void {
    const rng = this.#rng;
    this.state.teams[mine].stats.fouls++;
    const inBox = at !== null && isInBox(at);
    const card = rng.float();
    if (card < 0.05) this.#sendOff(mine, number, 'red');
    else if (card < (inBox ? 0.6 : 0.45)) this.#book(mine, number);
    if (inBox) this.#chance(other(mine), PENALTY_XG, false, true);
    else if (at && at.distance < 30) this.#chance(other(mine), 0.06, false);
  }

  /** He takes the penalty or free kick that he has won, as an extra moment. */
  #awardSetPiece(at: MomentSummary['foulAt'], me: MyMatch): void {
    if (!at || !me.onPitch) return;
    const kind = isInBox(at)
      ? 'penalty'
      : at.distance < 28 && Math.abs(at.side) < 14
        ? 'freeKick'
        : null;
    if (!kind) return;
    // It takes the place of a later moment when he already has as many as a match allows.
    if (me.moments + me.plan.length >= MOST_MOMENTS && !me.plan.pop()) return;
    this.#add({ type: 'setPiece', kind });
    this.state.request = { tick: this.state.tick, kind, seed: this.#rng.uint32() };
  }

  /** The end of the match colours the rating a little. */
  #finalRating(): void {
    const s = this.state;
    const { me } = s;
    const person = this.setup.me;
    if (!me || !person || me.played === 0) return;
    const lead = s.score[person.side] - s.score[other(person.side)];
    me.rating = clampRating(me.rating + (lead > 0 ? 0.25 : lead < 0 ? -0.15 : 0));
    me.rating = Math.round(me.rating * 10) / 10;
  }
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

function isInBox({
  distance,
  side,
}: {
  readonly distance: number;
  readonly side: number;
}): boolean {
  return distance < 16.5 && Math.abs(side) < 20.16;
}

function power(base: number, exponent: number): number {
  let result = 1;
  for (let i = 0; i < exponent; i++) result *= base;
  return result;
}

function startingGoals({ squads }: MatchSetup): [number, number] {
  return expectedGoals(teamStrength(squads[0].slice(0, 11)) - teamStrength(squads[1].slice(0, 11)));
}

function createTeam(squad: MatchSetup['squads'][number], rng: Rng, last: number): TeamState {
  const count = rng.int(3, MOST_SUBSTITUTIONS);
  const changes = Array.from({ length: count }, () => rng.int(56, last - 4)).sort((a, b) => a - b);
  return {
    on: squad.slice(0, 11).map(({ number }) => number),
    bench: squad.slice(11).map(({ number }) => number),
    booked: [],
    sentOff: [],
    substitutions: 0,
    changes,
    stats: { shots: 0, onTarget: 0, xg: 0, possession: 0, fouls: 0 },
  };
}

function createMe(setup: MatchSetup, last: number, rng: Rng): MyMatch | null {
  const { me, squads } = setup;
  if (!me) return null;
  const index = squads[me.side].findIndex(({ number }) => number === me.number);
  if (index < 0) throw new Error('the played person is not in the squad');
  const starts = index < 11;
  const entersAt = starts ? null : rng.int(52, 74);
  const from = entersAt ?? 0;
  const share = (last - from) / last;
  const plan = planMoments(
    me.position,
    countMoments(me.form, me.trust, share, rng, me.mates),
    from + 2,
    last - 1,
    rng,
  );
  // An average player gives back what is taken from the two teams, in his minutes.
  const expected = startingGoals(setup);
  const sum = (value: 'goals' | 'conceded'): number =>
    plan.reduce((total, { kind }) => total + KIND_VALUE[kind][value], 0);
  const attack = expected[me.side] * share;
  const defence = expected[other(me.side)] * share;
  return {
    onPitch: starts,
    entersAt,
    played: 0,
    energy: clamp(me.energy, 0, 1),
    rating: 6,
    goals: 0,
    assists: 0,
    plan,
    moments: 0,
    attackShare: clamp(sum('goals') / attack, SHARE[me.position], MOST_SHARE),
    defenceShare: clamp(sum('conceded') / defence, 0, MOST_SHARE),
  };
}

function createState(setup: MatchSetup): MatchState {
  const rng = Rng.fromSeed(setup.seed);
  const start = rng.fork('start');
  const stoppage: [number, number] = [start.int(1, 3), start.int(2, 6)];
  const last = 2 * HALF + stoppage[0] + stoppage[1];
  return {
    stage: 'before',
    tick: 0,
    stoppage,
    score: [0, 0],
    teams: [
      createTeam(setup.squads[0], rng.fork('home'), last),
      createTeam(setup.squads[1], rng.fork('away'), last),
    ],
    me: createMe(setup, last, rng.fork('me')),
    request: null,
    events: [],
    rng: rng.fork('minutes').state(),
  };
}
