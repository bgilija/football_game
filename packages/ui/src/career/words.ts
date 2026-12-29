import type { Engagement, News } from '@pk/core';
import type { IconName } from '../Icon.tsx';
import { format, translate, type Language, type MessageKey } from '../i18n/index.ts';
import type { ClubName, Names } from '../world/names.ts';

/** Euros in a short form: 17.200 or 4,2 mil. */
export function money(language: Language, euros: number): string {
  const locale = language === 'sr' ? 'sr-Latn' : 'en';
  const digits = { maximumFractionDigits: euros < 10_000_000 ? 1 : 0 };
  const amount =
    euros >= 1_000_000
      ? `${(euros / 1_000_000).toLocaleString(locale, digits)} ${translate(language, 'money.million')}`
      : Math.round(euros).toLocaleString(locale);
  return `€${amount}`;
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
): { readonly icon: IconName; readonly text: string } {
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
      return { icon: 'change', text: text(`news.${news.kind}`, { club }) };
    case 'free':
      return { icon: 'change', text: text('news.free') };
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
      return { icon: 'card', text: text('news.banned') };
    case 'award':
      return {
        icon: 'star',
        text: translate(language, `award.${news.award ?? 'playerOfTheMonth'}`),
      };
  }
}
