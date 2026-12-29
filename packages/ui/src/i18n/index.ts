import { en } from './en.ts';
import { sr } from './sr.ts';

export type MessageKey = keyof typeof en;
export type Messages = Readonly<Record<MessageKey, string>>;

export const languages = {
  en: { name: 'English', messages: en as Messages },
  sr: { name: 'Srpski', messages: sr },
} as const;

export type Language = keyof typeof languages;

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.hasOwn(languages, value);
}

/** First supported language in the user's preference order, English otherwise. */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return 'en';
}

/** A message with `{name}` replaced by values. */
export function format(
  language: Language,
  key: MessageKey,
  values: Readonly<Record<string, string>>,
): string {
  return translate(language, key).replace(
    /\{(\w+)\}/g,
    (whole, name: string) => values[name] ?? whole,
  );
}

export function translate(language: Language, key: MessageKey): string {
  return languages[language].messages[key];
}

/** A number with a point or a comma, as the language writes it. */
export function decimal(language: Language, value: number, digits?: number): string {
  return value.toLocaleString(language === 'sr' ? 'sr-Latn' : 'en', {
    minimumFractionDigits: digits ?? 0,
    maximumFractionDigits: digits ?? 1,
  });
}
