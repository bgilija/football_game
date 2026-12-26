import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { detectLanguage, isLanguage, type Language } from './i18n/index.ts';
import { TitleScreen } from './screens/TitleScreen.tsx';
import './style.css';

const LANGUAGE_KEY = 'language';

function initialLanguage(): Language {
  const stored = localStorage.getItem(LANGUAGE_KEY);
  return isLanguage(stored) ? stored : detectLanguage(navigator.languages);
}

function App() {
  const [language, setLanguage] = useState(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const choose = (next: Language): void => {
    localStorage.setItem(LANGUAGE_KEY, next);
    setLanguage(next);
  };
  return <TitleScreen language={language} onLanguage={choose} />;
}

const root = document.getElementById('ui');
if (!root) throw new Error('missing #ui element');
render(<App />, root);
