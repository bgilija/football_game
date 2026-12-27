import { EMPTY_PACK, readPack, writePack, type ClubEdit, type NamePack } from '@pk/content/pack';
import { WORLD, WORLD_CLUBS, WORLD_COUNTRIES } from '@pk/content/world';
import {
  createWorld,
  decideTie,
  HONOURS_PHASE,
  World,
  type Appointment,
  type Confederation,
  type MatchState,
  type PlayablePosition,
  type SaveGame,
} from '@pk/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import type { Fixture } from '../match/fixture.ts';
import { LiveMatch } from '../match/LiveMatch.tsx';
import { ClubPage } from '../world/ClubPage.tsx';
import { ContinentPage } from '../world/ContinentPage.tsx';
import { CountriesPage } from '../world/CountriesPage.tsx';
import { CountryPage } from '../world/CountryPage.tsx';
import { worldFixture } from '../world/fixture.ts';
import { Names } from '../world/names.ts';
import { NewGamePage } from '../world/NewGamePage.tsx';
import { SeasonPage, type LastResult } from '../world/SeasonPage.tsx';
import { SlotsPage } from '../world/SlotsPage.tsx';
import { loadNames, saveGame, saveNames, type Slot } from '../world/storage.ts';

interface Props {
  readonly language: Language;
  readonly onBack: () => void;
}

const FIRST_YEAR = 2026;
const wantedSeed = new URLSearchParams(location.search).get('seed');

type Place =
  | { readonly page: 'slots' }
  | { readonly page: 'new'; readonly slot: Slot }
  | { readonly page: 'game'; readonly slot: Slot; readonly game: SaveGame };

/** Everything that needs the world: saved games, a new game, and the seasons. */
export function GameScreen({ language, onBack }: Props) {
  const [pack, setPack] = useState<NamePack | null>(null);
  const [place, setPlace] = useState<Place>({ page: 'slots' });
  const [problem, setProblem] = useState(false);
  useEffect(() => {
    void loadNames()
      .then((text) => {
        const result = text === null ? null : readPack(text);
        setPack(result?.ok ? result.pack : EMPTY_PACK);
      })
      .catch(() => {
        // Without a database the game can be played but not saved.
        setPack(EMPTY_PACK);
        setProblem(true);
      });
  }, []);
  const names = useMemo(() => pack && new Names(language, pack), [language, pack]);
  if (!names) return <main class="page" data-screen="loading" />;
  const change = (next: NamePack): void => {
    setPack(next);
    saveNames(writePack(next)).catch(() => setProblem(true));
  };
  const warning = problem && (
    <p class="message warning" role="alert">
      {translate(language, 'save.problem')}
    </p>
  );
  if (place.page === 'slots') {
    return (
      <>
        <SlotsPage
          names={names}
          onOpen={(slot, { game }) => setPlace({ page: 'game', slot, game })}
          onNew={(slot) => setPlace({ page: 'new', slot })}
          onBack={onBack}
        />
        {warning}
      </>
    );
  }
  if (place.page === 'new') {
    return (
      <NewGamePage
        names={names}
        onStart={(club, position) => {
          const seed = wantedSeed === null ? Date.now() >>> 0 : Number(wantedSeed);
          const world = createWorld(WORLD, seed, FIRST_YEAR);
          world.state.club = club;
          // Leagues begin in August or in February. The game starts right before the first round.
          const { country } = world.homeOf(club);
          while (world.phase(country) !== 0) world.advance();
          const game: SaveGame = { world: world.state, position, match: null, ratings: [] };
          setPlace({ page: 'game', slot: place.slot, game });
        }}
        onBack={() => setPlace({ page: 'slots' })}
      />
    );
  }
  return (
    <>
      <Season
        names={names}
        game={place.game}
        onPack={change}
        onSave={(game) =>
          saveGame(place.slot, game).then(
            () => setProblem(false),
            () => setProblem(true),
          )
        }
        onBack={onBack}
      />
      {warning}
    </>
  );
}

type View =
  | { readonly page: 'season' }
  | { readonly page: 'club'; readonly club: number }
  | { readonly page: 'country'; readonly country: number; readonly level: number }
  | { readonly page: 'world' }
  | { readonly page: 'continent' };

interface SeasonProps {
  readonly names: Names;
  readonly game: SaveGame;
  readonly onPack: (pack: NamePack) => void;
  readonly onSave: (game: SaveGame) => Promise<void>;
  readonly onBack: () => void;
}

interface Playing {
  readonly appointment: Appointment;
  readonly fixture: Fixture;
  readonly saved: MatchState | undefined;
}

function Season({ names, game, onPack, onSave, onBack }: SeasonProps) {
  const [world] = useState(() => new World(WORLD, structuredClone(game.world)));
  const [interrupted, setInterrupted] = useState(game.match);
  const [ratings, setRatings] = useState(game.ratings);
  const [last, setLast] = useState<LastResult | null>(null);
  const [playing, setPlaying] = useState<Playing | null>(null);
  /** Pages that were opened one from another. The last one is shown. */
  const [path, setPath] = useState<readonly View[]>([{ page: 'season' }]);
  const [confederation, setConfederation] = useState<Confederation>(() => {
    const { country } = world.homeOf(world.state.club ?? 0);
    return world.country(country).confederation;
  });
  const { pack } = names;

  const save = (changes: Partial<SaveGame> = {}): void => {
    const { position } = game;
    void onSave({ world: world.state, position, match: interrupted, ratings, ...changes });
  };
  useEffect(() => save(), []);

  const open = (view: View): void => setPath([...path, view]);
  const close = (): void => setPath(path.slice(0, -1));

  /** To the next week, and on to the next match or the end of the season. */
  const forward = (): void => {
    const { country } = world.homeOf(world.state.club ?? 0);
    const season = world.season(country);
    do {
      world.advance();
    } while (world.appointments().length === 0 && !pausesAt(world, country));
    const fresh = world.season(country) === season ? ratings : [];
    setRatings(fresh);
    setInterrupted(null);
    save({ match: null, ratings: fresh });
  };

  const finish = (result: LastResult): void => {
    const rated = result.rating === null ? ratings : [...ratings, result.rating];
    setLast(result);
    setRatings(rated);
    setInterrupted(null);
    if (world.appointments().length === 0) {
      world.advance();
      const { country } = world.homeOf(world.state.club ?? 0);
      while (world.appointments().length === 0 && !pausesAt(world, country)) world.advance();
    }
    save({ match: null, ratings: rated });
  };

  if (playing) {
    const { appointment, fixture, saved } = playing;
    const difference = world.strength(appointment.home) - world.strength(appointment.away);
    const { home, away, seed, knockout } = appointment;
    return (
      <LiveMatch
        language={names.language}
        fixture={fixture}
        saved={saved}
        nextLabel="match.continue"
        onSave={(state) => {
          const match = { appointment, state: structuredClone(state) };
          setInterrupted(match);
          save({ match });
        }}
        decide={(score) =>
          knockout ? decideTie(home, away, score, difference, seed).penalties : null
        }
        onBack={() => {
          // The match goes on later from the last finished moment.
          setPlaying(null);
        }}
        onNext={({ state }) => {
          const tie = decideTie(home, away, state.score, difference, seed);
          world.record(appointment, state.score, knockout ? tie.winner : null);
          setPlaying(null);
          finish({ appointment, tie, rating: state.me?.rating ?? null });
        }}
      />
    );
  }

  const view = path.at(-1) ?? { page: 'season' };
  const openClub = (club: number): void => open({ page: 'club', club });
  switch (view.page) {
    case 'club':
      return (
        <ClubPage
          key={view.club}
          world={world}
          names={names}
          club={view.club}
          onEdit={(club, edit) => onPack(withClub(pack, club, edit))}
          onPlayer={(club, person, name) => {
            const key = `${WORLD_CLUBS[club]?.id}/${person.id}`;
            onPack({ ...pack, players: withEntry(pack.players, key, name) });
          }}
          onCountry={(country, level) => open({ page: 'country', country, level })}
          onBack={close}
        />
      );
    case 'country':
      return (
        <CountryPage
          key={view.country}
          world={world}
          names={names}
          country={view.country}
          level={view.level}
          onClub={openClub}
          onLeagueName={(country, level, name) => {
            const key = `${WORLD_COUNTRIES[country]?.code}/${level + 1}`;
            onPack({ ...pack, leagues: withEntry(pack.leagues, key, name) });
          }}
          onBack={close}
        />
      );
    case 'world':
      return (
        <CountriesPage
          names={names}
          confederation={confederation}
          onConfederation={setConfederation}
          onCountry={(country) => open({ page: 'country', country, level: 0 })}
          onContinent={() => open({ page: 'continent' })}
          onExport={() => download('pixel-career-names.json', writePack(pack))}
          onImport={async (text): Promise<MessageKey> => {
            const result = readPack(text);
            if (!result.ok) return `import.${result.problem}`;
            onPack(result.pack);
            return 'import.done';
          }}
          onBack={close}
        />
      );
    case 'continent':
      return (
        <ContinentPage
          world={world}
          names={names}
          confederation={confederation}
          onClub={openClub}
          onBack={close}
        />
      );
    case 'season':
      return (
        <SeasonPage
          world={world}
          names={names}
          last={last}
          interrupted={interrupted !== null}
          ratings={ratings}
          onPlay={(appointment) => {
            const wanted = interrupted?.appointment ?? appointment;
            const position: PlayablePosition = game.position;
            setPlaying({
              appointment: wanted,
              fixture: worldFixture(world, wanted, names, position),
              saved: interrupted?.state,
            });
          }}
          onSkip={(appointment) => {
            const tie = world.outcome(appointment);
            world.record(appointment, tie.score, appointment.knockout ? tie.winner : null);
            finish({ appointment, tie, rating: null });
          }}
          onForward={forward}
          onClub={openClub}
          onCountry={(country, level) => open({ page: 'country', country, level })}
          onWorld={() => open({ page: 'world' })}
          onBack={onBack}
        />
      );
  }
}

/** The end of a season is worth a stop, once. */
function pausesAt(world: World, country: number): boolean {
  return world.phase(country) === HONOURS_PHASE;
}

function withEntry(
  entries: Readonly<Record<string, string>>,
  key: string,
  name: string | null,
): Record<string, string> {
  const rest = Object.fromEntries(Object.entries(entries).filter(([each]) => each !== key));
  return name === null ? rest : { ...rest, [key]: name };
}

function withClub(pack: NamePack, club: number, edit: ClubEdit | null): NamePack {
  const id = WORLD_CLUBS[club]?.id ?? '';
  const rest = Object.fromEntries(Object.entries(pack.clubs).filter(([each]) => each !== id));
  return { ...pack, clubs: edit === null ? rest : { ...rest, [id]: edit } };
}

function download(name: string, text: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
