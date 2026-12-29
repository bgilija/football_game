import { render } from 'preact';
import { lazy, Suspense } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import { listenForBack } from './app/back.ts';
import { keepOffline } from './app/offline.ts';
import { detectLanguage, isLanguage, type Language } from './i18n/index.ts';
import { MatchScreen } from './screens/MatchScreen.tsx';
import { PracticeScreen } from './screens/PracticeScreen.tsx';
import { TitleScreen } from './screens/TitleScreen.tsx';
import '@fontsource/jersey-15/latin-400.css';
import '@fontsource/jersey-15/latin-ext-400.css';
import './style.css';

/** The data of the world is large, so it loads only for a game. */
const GameScreen = lazy(() =>
  import('./screens/GameScreen.tsx').then((module) => ({ default: module.GameScreen })),
);

const LANGUAGE_KEY = 'language';

function initialLanguage(): Language {
  const stored = localStorage.getItem(LANGUAGE_KEY);
  return isLanguage(stored) ? stored : detectLanguage(navigator.languages);
}

function App() {
  const [language, setLanguage] = useState(initialLanguage);
  const [update, setUpdate] = useState<(() => void) | null>(null);
  useEffect(() => keepOffline((start) => setUpdate(() => start)), []);
  const [screen, setScreen] = useState<'title' | 'game' | 'match' | 'practice'>('title');
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const choose = (next: Language): void => {
    localStorage.setItem(LANGUAGE_KEY, next);
    setLanguage(next);
  };
  const back = (): void => setScreen('title');
  if (screen === 'game') {
    return (
      <Suspense fallback={<main class="page" data-screen="loading" />}>
        <GameScreen language={language} onBack={back} />
      </Suspense>
    );
  }
  if (screen === 'match') return <MatchScreen language={language} onBack={back} />;
  if (screen === 'practice') return <PracticeScreen language={language} onBack={back} />;
  return (
    <TitleScreen
      language={language}
      onLanguage={choose}
      onPlay={() => setScreen('game')}
      onQuick={() => setScreen('match')}
      onPractice={() => setScreen('practice')}
      onUpdate={update}
    />
  );
}

const root = document.getElementById('ui');
if (!root) throw new Error('missing #ui element');
render(<App />, root);
listenForBack();
