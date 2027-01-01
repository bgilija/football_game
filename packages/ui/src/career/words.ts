import { rankOf, type Engagement, type LifeState, type News } from '@pk/core';
import type { PictureName } from '../Picture.tsx';
import { format, translate, type Language, type MessageKey } from '../i18n/index.ts';
import type { ClubName, Names } from '../world/names.ts';

/** What people call somebody at a level of a hobby: amateur, master and so on. */
export const rankWords = (language: Language, level: number): string =>
  translate(language, `hobby.rank.${rankOf(level)}` as MessageKey);

/** Euros in a short form: 17.200 or 4,2 mil. */
export function money(language: Language, euros: number): string {
  const locale = language === 'sr' ? 'sr-Latn' : 'en';
  const size = Math.abs(euros);
  const digits = { maximumFractionDigits: size < 10_000_000 ? 1 : 0 };
  const amount =
    size >= 1_000_000
      ? `${(size / 1_000_000).toLocaleString(locale, digits)} ${translate(language, 'money.million')}`
      : Math.round(size).toLocaleString(locale);
  return `${euros < 0 ? '−' : ''}€${amount}`;
}

/** The two teams of a match: clubs, their youth sides, or countries. */
export function teamsOf(names: Names, { team, appointment }: Engagement): [ClubName, ClubName] {
  const { home, away } = appointment;
  return team === 'nation'
    ? [names.nation(home), names.nation(away)]
    : [names.club(home), names.club(away)];
}

/** One line for something that happened. */
export function newsLine(
  names: Names,
  news: News,
  life?: LifeState,
): { readonly icon: PictureName; readonly text: string } {
  const { language } = names;
  const club = news.club === undefined ? '' : names.club(news.club).name;
  const weeks = String(news.weeks ?? 0);
  const text = (key: MessageKey, values: Readonly<Record<string, string>> = {}): string =>
    format(language, key, values);
  switch (news.kind) {
    case 'offer':
    case 'refused':
    case 'renewal':
    case 'loan':
    case 'loanEnds':
      return { icon: 'offers', text: text(`news.${news.kind}`, { club }) };
    case 'free':
      return { icon: 'offers', text: text('news.free') };
    case 'injury':
      return {
        icon: 'injury',
        text: text('news.injury', {
          injury: translate(language, `injury.${news.injury ?? 'bruise'}`),
          weeks,
        }),
      };
    case 'healthy':
      return { icon: 'injury', text: text('news.healthy') };
    case 'promoted':
    case 'demoted':
      return {
        icon: 'ball',
        text: text(`news.${news.kind}`, {
          status: translate(language, `status.${news.status ?? 'youth'}`),
        }),
      };
    case 'called':
      return { icon: 'star', text: text('news.called') };
    case 'banned':
      return { icon: 'banned', text: text('news.banned') };
    case 'award':
      return {
        icon: 'star',
        text: translate(language, `award.${news.award ?? 'playerOfTheMonth'}`),
      };
    case 'debt':
    case 'bank':
      return { icon: 'coin', text: text(`news.${news.kind}`) };
    case 'bootsWorn':
      return {
        icon: 'shopping',
        text: text('news.bootsWorn', { item: names.item(news.item ?? '') }),
      };
    case 'love':
      return {
        icon: 'partner',
        text: text('news.love', { name: life?.partner ? names.contact(life.partner) : '' }),
      };
    case 'alone':
      return { icon: 'partner', text: text('news.alone') };
    case 'hobby':
      return {
        icon: 'hobbies',
        text: text('news.hobby', {
          hobby: translate(language, `hobby.${news.item ?? 'guitar'}` as MessageKey),
          rank: rankWords(language, news.weeks ?? 1),
        }),
      };
    case 'newCoach':
      return {
        icon: 'people',
        text: text('news.newCoach', { name: life ? names.contact(life.coach) : '' }),
      };
    case 'dealOffer':
    case 'dealWarning':
    case 'dealFine':
    case 'dealOver':
    case 'dealEnds':
      return {
        icon: 'sponsors',
        text: text(`news.${news.kind}`, { sponsor: names.sponsor(news.sponsor ?? '') }),
      };
  }
}
