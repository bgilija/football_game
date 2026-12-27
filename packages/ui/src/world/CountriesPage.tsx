import { WORLD, WORLD_COUNTRIES } from '@pk/content/world';
import type { Confederation } from '@pk/core';
import { useRef, useState } from 'preact/hooks';
import { translate, type MessageKey } from '../i18n/index.ts';
import { ConfederationTabs } from './ContinentPage.tsx';
import type { Names } from './names.ts';
import { Page } from './parts.tsx';

interface ListProps {
  readonly names: Names;
  readonly confederation: Confederation;
  readonly onCountry: (country: number) => void;
}

/** Countries of a confederation, the strongest first. */
export function CountryList({ names, confederation, onCountry }: ListProps) {
  const countries = WORLD_COUNTRIES.map((info, index) => ({
    info,
    index,
    strength: WORLD.countries[index]?.strength ?? 0,
  }))
    .filter(({ info }) => info.confederation === confederation)
    .sort((a, b) => b.strength - a.strength);
  return (
    <ul class="choices">
      {countries.map(({ info, index, strength }) => (
        <li key={info.code}>
          <button type="button" data-country={info.code} onClick={() => onCountry(index)}>
            <span>{info.name[names.language]}</span>
            <small>{strength}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

interface Props {
  readonly names: Names;
  readonly confederation: Confederation;
  readonly onConfederation: (confederation: Confederation) => void;
  readonly onCountry: (country: number) => void;
  readonly onContinent: () => void;
  readonly onExport: () => void;
  /** Answers with a message for the person. */
  readonly onImport: (text: string) => Promise<MessageKey>;
  readonly onBack: () => void;
}

/** The whole world, and the names that can be taken to another device. */
export function CountriesPage(props: Props) {
  const { names, confederation, onConfederation, onCountry, onContinent } = props;
  const [message, setMessage] = useState<MessageKey | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const text = (key: MessageKey): string => translate(names.language, key);
  return (
    <Page
      language={names.language}
      name="world"
      title={text('world.title')}
      onBack={props.onBack}
      footer={
        <>
          <button type="button" onClick={props.onExport}>
            {text('world.export')}
          </button>
          <button type="button" onClick={() => file.current?.click()}>
            {text('world.import')}
          </button>
        </>
      }
    >
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (event) => {
          const input = event.currentTarget;
          const [chosen] = input.files ?? [];
          if (chosen) setMessage(await props.onImport(await chosen.text()));
          input.value = '';
        }}
      />
      {message && (
        <p class="message" role="status" data-message={message}>
          {text(message)}
        </p>
      )}
      <ConfederationTabs names={names} chosen={confederation} onChoose={onConfederation} />
      <button type="button" class="wide" onClick={onContinent}>
        {text('world.continental')}
      </button>
      <CountryList names={names} confederation={confederation} onCountry={onCountry} />
    </Page>
  );
}
