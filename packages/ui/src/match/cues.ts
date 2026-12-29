import type { MatchEvent, Outcome, TeamSide } from '@pk/core';

/** What can be heard while the match runs by itself. */
export type Cue = 'goal' | 'against' | 'fulltime';

/** Ends of a moment whose goal the pitch has already let him hear. */
const HEARD: Readonly<Partial<Record<Outcome, Cue>>> = {
  goal: 'goal',
  assist: 'goal',
  conceded: 'against',
};

/**
 * The sounds for what has just happened: joy for a goal of the own team, a groan for one of the
 * opponents, and the whistle at the end. `moment` is how a moment ended that led to these events.
 */
export function cuesFor(
  events: readonly MatchEvent[],
  mySide: TeamSide,
  moment: Outcome | null = null,
): Cue[] {
  let heard = moment === null ? undefined : HEARD[moment];
  const cues: Cue[] = [];
  for (const event of events) {
    if (event.type === 'fulltime') cues.push('fulltime');
    if (event.type !== 'goal') continue;
    const cue = event.side === mySide ? 'goal' : 'against';
    if (cue === heard) heard = undefined;
    else cues.push(cue);
  }
  return cues;
}
