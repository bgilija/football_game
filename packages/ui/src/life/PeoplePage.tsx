import { RELATIONS, type Career, type Contact, type Relation } from '@pk/core';
import { useState } from 'preact/hooks';
import { translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { ContactPortrait } from './pictures.tsx';
import { memoryWords } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onBack: () => void;
}

/** Everybody who has an opinion of him, plan section 10.2. */
export function PeoplePage({ career, names, onBack }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const text = (key: MessageKey): string => translate(names.language, key);
  const { state } = career.life;
  const { relations } = state;
  const people: Partial<Record<Relation, Contact | null>> = {
    coach: state.coach,
    partner: state.partner,
    agent: state.agent,
  };
  const card = (contact: Contact, relation: number) => {
    const name = names.contact(contact);
    const shown = open === contact.id;
    return (
      <button
        type="button"
        class="person"
        data-person={contact.id}
        aria-expanded={shown}
        onClick={() => setOpen(shown ? null : contact.id)}
      >
        <ContactPortrait contact={contact} relation={relation} />
        <span>
          {name}
          <small>{contact.traits.map((trait) => text(`trait.${trait}`)).join(', ')}</small>
          {shown && (
            <small class="memories">
              {contact.memories.length === 0
                ? text('people.nothing')
                : `${text('people.memories')}:`}
              {[...contact.memories].reverse().map((memory) => (
                <span key={memory.id} class={memory.mood > 0 ? 'good' : 'bad'}>
                  {memoryWords(names, memory, name)}
                </span>
              ))}
            </small>
          )}
        </span>
      </button>
    );
  };
  return (
    <Page language={names.language} name="people" title={text('life.people')} onBack={onBack}>
      <ul class="relations">
        {RELATIONS.map((relation) => {
          const contact = people[relation];
          const missing = relation === 'partner' && !contact;
          return (
            <li key={relation} data-relation={relation}>
              <p>
                <b>{text(`relation.${relation}`)}</b>
                <small>
                  {missing ? text('people.single') : text(`relation.${relation}.about`)}
                </small>
              </p>
              {!missing && (
                <div class="meter" data-value={Math.round(relations[relation])}>
                  <i
                    class={relations[relation] < 35 ? 'low' : ''}
                    style={{ width: `${relations[relation]}%` }}
                  />
                </div>
              )}
              {contact && card(contact, relations[relation])}
            </li>
          );
        })}
      </ul>
      <h3>{text('people.friends')}</h3>
      {state.mates.map((mate) => (
        <div key={mate.id}>{card(mate, relations.mates)}</div>
      ))}
    </Page>
  );
}
