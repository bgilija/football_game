import { GOAL_LINE, type Moment } from '@pk/core';
import type { MessageKey } from '../i18n/index.ts';

/** What to do right now, in a few words. */
export function hintFor(moment: Moment): MessageKey | null {
  const { phase, pending } = moment.state;
  if (phase === 'aim') return 'hint.aim';
  if (phase === 'contact') return 'hint.contact';
  if (phase === 'meet') return 'hint.meet';
  if (phase !== 'live' || pending) return null;
  return liveHint(moment);
}

/** The hint for running play, which is also shown before it starts. */
export function liveHint(moment: Moment): MessageKey {
  const { owner, me, rebounds } = moment.state;
  const hasBall = owner === 0;
  const { objective, firstTime } = moment.info;
  if (moment.setPiece) return 'hint.setPiece';
  if (moment.meetingPlace) return 'hint.circle';
  if (rebounds > 0 && owner === null) return 'hint.loose';
  if (firstTime && !hasBall) return 'hint.firstTime';
  const { kind } = moment.setup;
  if (kind === 'track' || kind === 'interception') return 'hint.mark';
  if (moment.defending) return 'hint.defend';
  if (kind === 'slalom') return 'hint.slalom';
  if (kind === 'gates') return 'hint.gate';
  if (kind === 'getOpen') return 'hint.getOpen';
  if (kind === 'beatOffside') return 'hint.offside';
  if (objective === 'advance') return 'hint.feint';
  if (kind === 'oneTwo' && moment.state.fed && !hasBall) return 'hint.getOpen';
  if (objective === 'feed' || kind === 'oneTwo') return 'hint.pass';
  return GOAL_LINE - me.x < 17 ? 'hint.shoot' : 'hint.run';
}

/** Never under the thumb: above the controls, above the big ball, or away from its way. */
export function hintPlace(phase: string, setPiece: boolean): string {
  if (phase === 'contact') return 'over-ball';
  if (phase === 'meet') return 'top';
  return setPiece ? '' : 'over-controls';
}
