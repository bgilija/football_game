import type { Look } from '@pk/content';
import type { NamePack } from '@pk/content/pack';
import { PEOPLE, WORLD_CLUBS, WORLD_COUNTRIES } from '@pk/content/world';
import type { CompetitionId, Person } from '@pk/core';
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
