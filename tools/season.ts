import { WORLD, WORLD_CLUBS, WORLD_COUNTRIES } from '@pk/content/world';
import { createWorld } from '@pk/core';

/** `npm run season -- RS 5 7`: tables and winners of a country for some seasons with a seed. */
const [code = 'RS', years = '1', seed = '1'] = process.argv.slice(2);
const country = WORLD_COUNTRIES.findIndex((each) => each.code === code);
if (country < 0) {
  console.error(`unknown country ${code}`);
  process.exit(2);
}
const name = (club: number): string => WORLD_CLUBS[club]?.name ?? '';
const world = createWorld(WORLD, Number(seed), 2026);
while (world.phase(country) !== 0) world.advance();
for (let year = 0; year < Number(years); year++) {
  while (world.phase(country) !== 41) world.advance();
  world.state.leagues[country]?.forEach((_, level) => {
    console.log(`\n${code} ${world.season(country)}, league ${level + 1}`);
    world.table(country, level).forEach((row, place) => {
      const goals = `${row.scored}:${row.conceded}`;
      console.log(
        `${String(place + 1).padStart(2)} ${name(row.club).padEnd(34)} ${goals.padStart(7)} ${row.points}`,
      );
    });
  });
  console.log(`cup: ${name(world.cup(country).at(-1)?.[0]?.winner ?? 0)}`);
  while (world.phase(country) !== 0) world.advance();
}
