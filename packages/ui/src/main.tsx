import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { detectLanguage, isLanguage, type Language } from './i18n/index.ts';
import { PracticeScreen } from './screens/PracticeScreen.tsx';
import { TitleScreen } from './screens/TitleScreen.tsx';
import './style.css';

const LANGUAGE_KEY = 'language';

function initialLanguage(): Language {
  const stored = localStorage.getItem(LANGUAGE_KEY);
  return isLanguage(stored) ? stored : detectLanguage(navigator.languages);
}

function App() {
  const [language, setLanguage] = useState(initialLanguage);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const choose = (next: Language): void => {
    localStorage.setItem(LANGUAGE_KEY, next);
    setLanguage(next);
  };
  if (playing) return <PracticeScreen language={language} onBack={() => setPlaying(false)} />;
  return <TitleScreen language={language} onLanguage={choose} onPlay={() => setPlaying(true)} />;
}

const root = document.getElementById('ui');
if (!root) throw new Error('missing #ui element');
render(<App />, root);
