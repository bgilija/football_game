import { isSuccess, type MatchEvent, type TeamSide } from '@pk/core';
import { format, translate, type Language, type MessageKey } from '../i18n/index.ts';
import type { PictureName } from '../Picture.tsx';
import type { Fixture } from './fixture.ts';

export type Tone = 'plain' | 'mine' | 'tried' | 'goal' | 'against' | 'card' | 'red' | 'phase';

export interface FeedLine {
  readonly tone: Tone;
  /** A short sign in front of the text. It repeats what the text says. */
  readonly icon: PictureName | null;
  readonly text: string;
}

/** One line of the report for an event. The same event always gives the same words. */
export function describe(event: MatchEvent, fixture: Fixture, language: Language): FeedLine {
  const me = fixture.setup.me;
  const say = (key: MessageKey, values: Readonly<Record<string, string>> = {}): string =>
    format(language, key, values);
  const isMe = (side: TeamSide, number: number): boolean =>
    me?.side === side && me.number === number;
  const name = (side: TeamSide, number: number): string =>
    fixture.names[side].get(number) ?? String(number);
  const club = (side: TeamSide): string => fixture.clubs[side].name;
  const vary = <T>(options: readonly T[]): T => options[event.tick % options.length] as T;

  switch (event.type) {
    case 'kickoff':
    case 'halftime':
    case 'fulltime':
      return { tone: 'phase', icon: null, text: say(`feed.${event.type}`) };
    case 'goal': {
      const { side, scorer, assist, penalty } = event;
      const tone = me && side !== me.side ? 'against' : 'goal';
      const player = name(side, scorer);
      if (isMe(side, scorer)) return { tone, icon: 'ball', text: say('feed.goal.me') };
      if (assist !== null && isMe(side, assist)) {
        return { tone, icon: 'ball', text: say('feed.goal.myAssist', { player }) };
      }
      if (penalty) return { tone, icon: 'ball', text: say('feed.goal.penalty', { player }) };
      const key = vary(['feed.goal.0', 'feed.goal.1', 'feed.goal.2'] as const);
      const helper = assist === null ? '' : ` (${name(side, assist)})`;
      return { tone, icon: 'ball', text: say(key, { player, club: club(side) }) + helper };
    }
    case 'chance': {
      const { side, player, miss } = event;
      const key = vary([`feed.${miss}.0`, `feed.${miss}.1`] as const);
      return { tone: 'plain', icon: 'wide', text: say(key, { player: name(side, player) }) };
    }
    case 'yellow':
    case 'secondYellow':
    case 'red': {
      const { side, player, type } = event;
      const mine = isMe(side, player);
      const text = mine
        ? say(`feed.${type}.me`)
        : say(`feed.${type}`, { player: name(side, player) });
      return {
        tone: type === 'yellow' ? 'card' : 'red',
        icon: type === 'yellow' ? 'booked' : 'banned',
        text,
      };
    }
    case 'substitution': {
      const { side, on, off, injury } = event;
      const values = { on: name(side, on), off: name(side, off), club: club(side) };
      if (isMe(side, on)) return { tone: 'mine', icon: 'change', text: say('feed.comeOn', values) };
      if (isMe(side, off)) {
        return { tone: 'mine', icon: 'change', text: say('feed.goOff', values) };
      }
      const key = injury ? 'feed.injury' : 'feed.substitution';
      return { tone: 'plain', icon: injury ? 'injury' : 'change', text: say(key, values) };
    }
    case 'moment':
      return {
        tone: isSuccess(event.outcome) ? 'mine' : 'tried',
        icon: isSuccess(event.outcome) ? 'star' : 'failed',
        text: `${translate(language, `task.${event.kind}`)}: ${translate(language, `outcome.${event.outcome}`)}`,
      };
    case 'setPiece':
      return { tone: 'mine', icon: 'star', text: say(`feed.setPiece.${event.kind}`) };
  }
}

/** A goal or a red card in a few words, for the list after the match. */
export function summary(event: MatchEvent, fixture: Fixture, language: Language): FeedLine {
  const line = describe(event, fixture, language);
  if (event.type !== 'goal') return line;
  const me = fixture.setup.me;
  const name = (number: number): string =>
    me?.side === event.side && me.number === number
      ? translate(language, 'match.you')
      : (fixture.names[event.side].get(number) ?? String(number));
  const { scorer, assist, penalty } = event;
  const extra = penalty
    ? translate(language, 'match.penalty')
    : assist === null
      ? ''
      : name(assist);
  return { ...line, text: name(scorer) + (extra ? ` (${extra})` : '') };
}
