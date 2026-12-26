import { appConfig } from '../../../../app.config.ts';
import { languages, translate, type Language } from '../i18n/index.ts';

interface Props {
  readonly language: Language;
  readonly onLanguage: (language: Language) => void;
  readonly onPlay: () => void;
}

export function TitleScreen({ language, onLanguage, onPlay }: Props) {
  return (
    <main class="title" data-screen="title">
      <header>
        <img src="/icon.svg" alt="" width="96" height="96" />
        <h1>{appConfig.title}</h1>
        <p>{translate(language, 'title.tagline')}</p>
      </header>
      <button type="button" class="play" onClick={onPlay}>
        {translate(language, 'title.play')}
      </button>
      <div class="language" role="group" aria-label={translate(language, 'title.language')}>
        {(Object.keys(languages) as Language[]).map((id) => (
          <button
            key={id}
            type="button"
            lang={id}
            aria-pressed={id === language}
            onClick={() => onLanguage(id)}
          >
            {languages[id].name}
          </button>
        ))}
      </div>
      <footer>
        {translate(language, 'title.status')} · {appConfig.version}
      </footer>
    </main>
  );
}
