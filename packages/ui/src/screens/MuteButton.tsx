import { Icon } from '../Icon.tsx';
import { translate, type Language } from '../i18n/index.ts';

interface Props {
  readonly language: Language;
  readonly muted: boolean;
  readonly onChange: (muted: boolean) => void;
}

export function MuteButton({ language, muted, onChange }: Props) {
  return (
    <button
      type="button"
      class="icon"
      aria-label={translate(language, muted ? 'moment.unmute' : 'moment.mute')}
      aria-pressed={muted}
      onClick={() => onChange(!muted)}
    >
      <Icon name={muted ? 'muted' : 'sound'} size={22} />
    </button>
  );
}
