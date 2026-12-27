import { COLORS, DIVISIONS, SHAPES, SYMBOLS, type Look } from '@pk/content';
import type { ClubEdit } from '@pk/content/pack';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import type { ClubName } from './names.ts';

const LONGEST = 40;

interface NameFormProps {
  readonly language: Language;
  readonly value: string;
  /** Null brings the original name back. */
  readonly onSave: (name: string | null) => void;
  readonly onCancel: () => void;
}

/** One name to change, for leagues and players. */
export function NameForm({ language, value, onSave, onCancel }: NameFormProps) {
  const [name, setName] = useState(value);
  const text = (key: MessageKey): string => translate(language, key);
  return (
    <form
      class="editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) onSave(name.trim());
      }}
    >
      <label>
        {text('edit.name')}
        <input
          type="text"
          value={name}
          maxLength={LONGEST}
          onInput={(event) => setName(event.currentTarget.value)}
        />
      </label>
      <div class="actions">
        <button type="button" onClick={onCancel}>
          {text('edit.cancel')}
        </button>
        <button type="button" onClick={() => onSave(null)}>
          {text('edit.reset')}
        </button>
        <button type="submit" class="keep">
          {text('edit.save')}
        </button>
      </div>
    </form>
  );
}

interface ClubEditorProps {
  readonly language: Language;
  readonly club: ClubName;
  readonly onSave: (edit: ClubEdit | null) => void;
  readonly onCancel: () => void;
}

/** Name, colours and badge of a club. */
export function ClubEditor({ language, club, onSave, onCancel }: ClubEditorProps) {
  const [name, setName] = useState(club.name);
  const [short, setShort] = useState(club.short);
  const [look, setLook] = useState<Look>(club.look);
  const text = (key: MessageKey): string => translate(language, key);
  const valid = name.trim().length > 0 && /^\p{Lu}[\p{Lu}\p{N}]{1,2}$/u.test(short);
  const step = (part: 'shape' | 'division' | 'symbol', count: number) => (
    <div class="stepper">
      <button
        type="button"
        onClick={() => setLook({ ...look, [part]: (look[part] + count - 1) % count })}
      >
        <Icon name="back" size={18} />
        <span class="hidden">{text('country.before')}</span>
      </button>
      <b>
        {text(`edit.${part}`)} {look[part] + 1}/{count}
      </b>
      <button type="button" onClick={() => setLook({ ...look, [part]: (look[part] + 1) % count })}>
        <Icon name="forward" size={18} />
        <span class="hidden">{text('country.after')}</span>
      </button>
    </div>
  );
  const colors = (part: 'first' | 'second') => (
    <fieldset class="colors">
      <legend>{text(`edit.${part}`)}</legend>
      {COLORS.map((color, index) => (
        <button
          key={color}
          type="button"
          style={{ background: color }}
          aria-label={`${text(`edit.${part}`)} ${index + 1}`}
          aria-pressed={look[part] === index}
          onClick={() => setLook({ ...look, [part]: index })}
        />
      ))}
    </fieldset>
  );
  return (
    <form
      class="editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) onSave({ name: name.trim(), short, look });
      }}
    >
      <div class="identity">
        <Crest look={look} size="large" />
        <div>
          <label>
            {text('edit.name')}
            <input
              type="text"
              name="club"
              value={name}
              maxLength={LONGEST}
              onInput={(event) => setName(event.currentTarget.value)}
            />
          </label>
          <label>
            {text('edit.short')}
            <input
              type="text"
              name="short"
              value={short}
              maxLength={3}
              onInput={(event) => setShort(event.currentTarget.value.toUpperCase())}
            />
          </label>
        </div>
      </div>
      {step('shape', SHAPES)}
      {step('division', DIVISIONS)}
      {step('symbol', SYMBOLS.length)}
      {colors('first')}
      {colors('second')}
      <div class="actions">
        <button type="button" onClick={onCancel}>
          {text('edit.cancel')}
        </button>
        <button type="button" onClick={() => onSave(null)}>
          {text('edit.reset')}
        </button>
        <button type="submit" class="keep" disabled={!valid}>
          {text('edit.save')}
        </button>
      </div>
    </form>
  );
}
