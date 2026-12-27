import {
  createSquad,
  evenAttributes,
  Match,
  PLAYABLE_POSITIONS,
  Rng,
  summarise,
  type MatchSetup,
  type MomentSetup,
  type MomentSummary,
  type PlayablePosition,
  type TeamSide,
} from '@pk/core';
import { generateMatchMoment } from './generator.ts';
import { playMoment } from './player.ts';
import { BOTS, type BotName } from './shooter.ts';

/** Shirt numbers of the first eleven in the squads of `createSquad`. */
export const NUMBER_OF_POSITION: Readonly<Record<PlayablePosition, number>> = {
  striker: 9,
  winger: 7,
  midfielder: 8,
  fullBack: 2,
  centreBack: 4,
};

/** A match between equal teams in which a bot of their level plays. */
export function matchSetup(
  bot: BotName,
  position: PlayablePosition,
  seed: number,
  options: { readonly difference?: number; readonly bench?: boolean } = {},
): MatchSetup {
  const rng = Rng.fromSeed(seed).fork('match setup');
  const { skill } = BOTS[bot];
  const side: TeamSide = rng.chance(0.5) ? 0 : 1;
  const mine = createSquad(skill + (options.difference ?? 0) / 2, rng.fork('mine'));
  const theirs = createSquad(skill - (options.difference ?? 0) / 2, rng.fork('theirs'));
  const number = options.bench ? 19 : NUMBER_OF_POSITION[position];
  return {
    seed,
    squads: side === 0 ? [mine, theirs] : [theirs, mine],
    me: {
      side,
      number,
      position,
      attributes: evenAttributes(skill),
      foot: 'right',
      energy: 1,
      form: rng.range(0.2, 0.9),
      trust: rng.range(0.2, 0.9),
    },
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: [],
  };
}

export interface PlayedMatch {
  readonly match: Match;
  /** Real seconds spent inside moments. */
  readonly momentSeconds: number;
  /** How each moment ended, to play the same match again. */
  readonly summaries: readonly MomentSummary[];
}

/** Plays a whole match. Without `generate` some moments may be hopeless, but it is quicker. */
export function playMatch(setup: MatchSetup, bot: BotName, generate = true): PlayedMatch {
  const match = new Match(setup);
  const summaries: MomentSummary[] = [];
  let steps = 0;
  while (match.state.stage !== 'over') {
    const { request } = match.state;
    if (!request) {
      match.advance();
      continue;
    }
    const wanted: MomentSetup = match.momentSetup(request);
    const moment = playMoment(
      generate ? generateMatchMoment(wanted).setup : wanted,
      bot,
      undefined,
      0,
      () => steps++,
    );
    const summary = summarise(moment);
    summaries.push(summary);
    match.resolve(summary);
  }
  return { match, momentSeconds: steps / 120, summaries };
}

export interface MatchTotals {
  matches: number;
  minutes: number;
  rating: number;
  goals: number;
  assists: number;
  /** Goals of the own team and of the opponents. */
  team: number;
  opponents: number;
  /** Goals per match that the strength of the teams alone promises. */
  promised: number;
  yellows: number;
  reds: number;
  takenOff: number;
  momentSeconds: number;
  fewestMoments: number;
  mostMoments: number;
  moments: number;
  /** Matches with a goal or an assist. */
  involved: number;
  sameKindInRow: number;
}

/** Average results of a bot over many matches, in one position or in all of them. */
export function measureMatches(
  bot: BotName,
  position: PlayablePosition | null,
  firstSeed: number,
  matches: number,
  generate = true,
  onMatch: (played: PlayedMatch) => void = () => {},
): MatchTotals {
  const totals: MatchTotals = {
    matches,
    minutes: 0,
    rating: 0,
    goals: 0,
    assists: 0,
    team: 0,
    opponents: 0,
    promised: 0,
    yellows: 0,
    reds: 0,
    takenOff: 0,
    momentSeconds: 0,
    fewestMoments: Infinity,
    mostMoments: 0,
    moments: 0,
    involved: 0,
    sameKindInRow: 0,
  };
  for (let i = 0; i < matches; i++) {
    const place = position ?? PLAYABLE_POSITIONS[i % PLAYABLE_POSITIONS.length] ?? 'striker';
    const setup = matchSetup(bot, place, firstSeed + i);
    const played = playMatch(setup, bot, generate);
    onMatch(played);
    const { match, momentSeconds } = played;
    const { me, score, teams, events } = match.state;
    if (!me || !setup.me) continue;
    const { side, number } = setup.me;
    totals.minutes += me.played;
    totals.rating += me.rating;
    totals.goals += me.goals;
    totals.assists += me.assists;
    totals.team += score[side];
    totals.opponents += score[side === 0 ? 1 : 0];
    totals.promised += 1.32 * (side === 0 ? 1.13 : 0.9);
    if (teams[side].booked.includes(number)) totals.yellows++;
    if (teams[side].sentOff.includes(number)) totals.reds++;
    else if (!me.onPitch) totals.takenOff++;
    totals.momentSeconds += momentSeconds;
    totals.moments += me.moments;
    totals.fewestMoments = Math.min(totals.fewestMoments, me.moments);
    totals.mostMoments = Math.max(totals.mostMoments, me.moments);
    if (me.goals + me.assists > 0) totals.involved++;
    const kinds = events.flatMap((event) => (event.type === 'moment' ? [event.kind] : []));
    let row = 1;
    kinds.forEach((kind, at) => {
      row = kind === kinds[at - 1] ? row + 1 : 1;
      totals.sameKindInRow = Math.max(totals.sameKindInRow, row);
    });
  }
  return totals;
}
