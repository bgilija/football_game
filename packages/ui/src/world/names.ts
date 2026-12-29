import { lookFrom, type Look } from '@pk/content';
import type { NamePack } from '@pk/content/pack';
import { PEOPLE, WORLD_CLUBS, WORLD_COUNTRIES } from '@pk/content/world';
import {
  mixSeed,
  seedFromText,
  type Career,
  type CompetitionId,
  type Person,
  type World,
} from '@pk/core';
import { translate, type Language } from '../i18n/index.ts';

export interface ClubName {
  readonly id: string;
  readonly name: string;
  readonly short: string;
  readonly look: Look;
}

/** Turns the numbers of the simulation into words, with the changes of the person applied. */
export class Names {
  readonly language: Language;
  readonly pack: NamePack;

  constructor(language: Language, pack: NamePack) {
    this.language = language;
    this.pack = pack;
  }

  club(index: number): ClubName {
    const club = WORLD_CLUBS[index];
    if (!club) throw new Error(`no club ${index}`);
    const edit = Object.hasOwn(this.pack.clubs, club.id) ? this.pack.clubs[club.id] : undefined;
    return {
      id: club.id,
      name: edit?.name ?? club.name,
      short: edit?.short ?? club.short,
      look: edit?.look ?? club.look,
    };
  }

  /** A country as a team, with a badge of its own. */
  nation(index: number): ClubName {
    const code = WORLD_COUNTRIES[index]?.code ?? '';
    const name = this.country(index);
    const short = name.replaceAll(' ', '').slice(0, 3).toLocaleUpperCase(this.language);
    return { id: code, name, short, look: lookFrom(seedFromText(`nation ${code}`)) };
  }

  /** The played person. Whoever has no name yet gets one from his country. */
  me({ state, world }: Career): { readonly full: string; readonly last: string } {
    const { name, nation } = state.person;
    if (name) return { full: `${name.first} ${name.last}`.trim(), last: name.last };
    const people = PEOPLE[WORLD_COUNTRIES[nation]?.tongue ?? ''];
    const pick = (list: readonly string[] = [], part: number): string =>
      list[mixSeed(world.state.seed, part) % Math.max(1, list.length)] ?? '';
    const last = pick(people?.last, 2);
    return { full: `${pick(people?.first, 1)} ${last}`.trim(), last };
  }

  /** A season in the calendar of a club. One that crosses the new year has two numbers. */
  seasonName(world: World, club: number, season: number): string {
    if (world.country(world.homeOf(club).country).calendarYear) return String(season);
    return `${season}/${String((season + 1) % 100).padStart(2, '0')}`;
  }

  country(index: number): string {
    return WORLD_COUNTRIES[index]?.name[this.language] ?? '';
  }

  league(country: number, level: number): string {
    const key = `${WORLD_COUNTRIES[country]?.code}/${level + 1}`;
    if (Object.hasOwn(this.pack.leagues, key)) return this.pack.leagues[key] ?? '';
    return translate(this.language, `competition.league.${(level + 1) as 1 | 2 | 3 | 4}`);
  }

  competition(id: CompetitionId): string {
    switch (id.type) {
      case 'league':
        return this.league(id.country, id.level);
      case 'cup':
        return translate(this.language, 'competition.cup');
      case 'nations':
        return translate(
          this.language,
          id.confederation === null
            ? 'competition.world'
            : `competition.nations.${id.confederation}`,
        );
      case 'continental':
        return translate(this.language, `competition.continental.${id.confederation}.${id.cup}`);
    }
  }

  /** Given name and surname of a player of a club. */
  person(
    club: number,
    person: Person,
    country: number,
  ): { readonly full: string; readonly last: string } {
    const key = `${WORLD_CLUBS[club]?.id}/${person.id}`;
    if (Object.hasOwn(this.pack.players, key)) {
      const full = this.pack.players[key] ?? '';
      return { full, last: full.split(' ').at(-1) ?? full };
    }
    const people = PEOPLE[WORLD_COUNTRIES[country]?.tongue ?? ''];
    if (!people) return { full: String(person.number), last: String(person.number) };
    const first = people.first[person.first % people.first.length] ?? '';
    const last = people.last[person.last % people.last.length] ?? '';
    return { full: `${first} ${last}`, last };
  }
}
