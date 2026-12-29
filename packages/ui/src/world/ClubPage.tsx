import type { ClubEdit } from '@pk/content/pack';
import { WORLD_CLUBS } from '@pk/content/world';
import { MY_NUMBERS, type Career, type Person } from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import { ClubEditor, NameForm } from './editors.tsx';
import { squadOfClub } from './fixture.ts';
import type { Names } from './names.ts';
import { Page } from './parts.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly club: number;
  readonly onEdit: (club: number, edit: ClubEdit | null) => void;
  readonly onPlayer: (club: number, person: Person, name: string | null) => void;
  readonly onCountry: (country: number, level: number) => void;
  readonly onBack: () => void;
}

/** A club with its badge, facts and squad, all of which can be renamed. */
export function ClubPage({ career, names, club, onEdit, onPlayer, onCountry, onBack }: Props) {
  const { world } = career;
  const { position } = career.state.person;
  const [editing, setEditing] = useState(false);
  const [person, setPerson] = useState<Person | null>(null);
  const text = (key: MessageKey): string => translate(names.language, key);
  const info = WORLD_CLUBS[club];
  const { country, level } = world.homeOf(club);
  const place = world.table(country, level).findIndex((row) => row.club === club) + 1;
  const shown = names.club(club);
  const titles = world.state.honours.reduce(
    (count, { countries }) => count + (countries[country]?.[0] === club ? 1 : 0),
    0,
  );
  return (
    <Page language={names.language} name="club" title={shown.name} onBack={onBack}>
      {editing ? (
        <ClubEditor
          language={names.language}
          club={shown}
          onSave={(edit) => {
            onEdit(club, edit);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <section class="club-card">
            <Crest look={shown.look} size="large" />
            <dl>
              <div>
                <dt>{text('club.city')}</dt>
                <dd>{info?.city}</dd>
              </div>
              <div>
                <dt>{text('club.founded')}</dt>
                <dd>{info?.founded}</dd>
              </div>
              <div>
                <dt>{text('club.strength')}</dt>
                <dd>{Math.round(world.strength(club))}</dd>
              </div>
              <div>
                <dt>{text('club.titles')}</dt>
                <dd>{titles}</dd>
              </div>
            </dl>
          </section>
          <div class="actions">
            <button type="button" onClick={() => onCountry(country, level)}>
              {names.country(country)},{' '}
              {format(names.language, 'club.place', { place: String(place) })}
            </button>
            <button type="button" onClick={() => setEditing(true)}>
              <Icon name="pen" size={16} /> {text('edit.club')}
            </button>
          </div>
          <h3>{text('club.squad')}</h3>
          {person && (
            <NameForm
              key={person.id}
              language={names.language}
              value={names.person(club, person, country).full}
              onSave={(name) => {
                onPlayer(club, person, name);
                setPerson(null);
              }}
              onCancel={() => setPerson(null)}
            />
          )}
          <table class="squad">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">{text('club.player')}</th>
                <th scope="col">{text('club.age')}</th>
                <th scope="col">{text('club.skill')}</th>
              </tr>
            </thead>
            <tbody>
              {club === career.club && (
                <tr class="own">
                  <td>{MY_NUMBERS[position]}</td>
                  <th scope="row">
                    {names.me(career).full}
                    <small>{text(`status.${career.status}`)}</small>
                  </th>
                  <td>{career.age}</td>
                  <td>
                    <b>{Math.round(career.ability)}</b>
                  </td>
                </tr>
              )}
              {squadOfClub(world, club).map((each) => (
                <tr key={each.id} onClick={() => setPerson(each)}>
                  <td>{each.number}</td>
                  <th scope="row">
                    {names.person(club, each, country).full}
                    <small>{text(`position.${each.position}`)}</small>
                  </th>
                  <td>{each.age}</td>
                  <td>
                    <b>{each.skill}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Page>
  );
}
