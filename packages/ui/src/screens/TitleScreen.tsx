import { drawTitlePicture } from '@pk/game/picture';
import { useEffect, useRef } from 'preact/hooks';
import { appConfig } from '../../../../app.config.ts';
import { languages, translate, type Language } from '../i18n/index.ts';

interface Props {
  readonly language: Language;
  readonly onLanguage: (language: Language) => void;
  readonly onPlay: () => void;
  readonly onQuick: () => void;
  readonly onPractice: () => void;
  /** Starts a newer version that has been downloaded, if there is one. */
  readonly onUpdate: (() => void) | null;
}

export function TitleScreen(props: Props) {
  const { language, onLanguage, onPlay, onQuick, onPractice, onUpdate } = props;
  const picture = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = picture.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => drawTitlePicture(canvas));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  const [first = '', ...rest] = appConfig.title.split(' ');
  return (
    <main class="title" data-screen="title">
      <canvas ref={picture} aria-hidden="true" />
      <header>
        <h1>
          <span>{first}</span> <span>{rest.join(' ')}</span>
        </h1>
      </header>
      <section>
        {onUpdate ? (
          <button type="button" class="update" data-update onClick={onUpdate}>
            {translate(language, 'title.update')}
          </button>
        ) : (
          <p>{translate(language, 'title.tagline')}</p>
        )}
        <button type="button" class="play" onClick={onPlay}>
          {translate(language, 'title.play')}
        </button>
        <div class="more">
          <button type="button" onClick={onQuick}>
            {translate(language, 'title.quick')}
          </button>
          <button type="button" onClick={onPractice}>
            {translate(language, 'title.practice')}
          </button>
        </div>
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
        <small data-version>
          {appConfig.version} · {__BUILD__}
        </small>
      </section>
    </main>
  );
}
