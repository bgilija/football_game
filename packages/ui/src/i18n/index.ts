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

export function translate(language: Language, key: MessageKey): string {
  return languages[language].messages[key];
}
