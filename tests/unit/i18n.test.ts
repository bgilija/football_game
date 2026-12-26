import { detectLanguage, isLanguage, languages } from '@pk/ui';
import { expect, it } from 'vitest';

it('has the same non-empty messages in every language', () => {
  const keys = Object.keys(languages.en.messages).sort();
  for (const { messages } of Object.values(languages)) {
    expect(Object.keys(messages).sort()).toEqual(keys);
    for (const text of Object.values(messages)) expect(text.trim()).not.toBe('');
  }
});

it('detects a supported language and falls back to English', () => {
  expect(detectLanguage(['sr-Latn-RS', 'en'])).toBe('sr');
  expect(detectLanguage(['de-DE', 'sr'])).toBe('sr');
  expect(detectLanguage(['de-DE'])).toBe('en');
  expect(isLanguage('toString')).toBe(false);
});
