import { cityTheme, type CityTheme } from '@pk/content/cities';
import { WORLD_CLUBS } from '@pk/content/world';
import { FUN_INFO, mixSeed, type Career, type FunName } from '@pk/core';
import { decimal, format, translate, type Language } from '../i18n/index.ts';

export const themeOf = (career: Career): CityTheme => cityTheme(career.country);

/** The town of his club, and a number of its own, so that its houses always look the same. */
export const townName = (career: Career): string => WORLD_CLUBS[career.club]?.city ?? '';
export const townSeed = (career: Career): number =>
  mixSeed(career.world.state.seed, 90, career.club);

/** Seconds, points or kilograms, as the game counts. */
export function resultWords(language: Language, game: FunName, result: number): string {
  switch (FUN_INFO[game].unit) {
    case 'seconds':
      return `${decimal(language, result, 2)} s`;
    case 'grams':
      return `${decimal(language, result / 1000, 1)} kg`;
    case 'strokes':
      return format(language, 'fun.strokes', { count: String(result) });
    case 'points':
      return `${result} ${translate(language, 'fun.points')}`;
  }
}
