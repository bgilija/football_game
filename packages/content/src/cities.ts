import { WORLD_COUNTRIES } from './world.ts';

/** Looks of cities, plan section 10.8. Every country has one of them. */
export const CITY_THEMES = [
  'brick',
  'central',
  'mediterranean',
  'balkan',
  'nordic',
  'eastern',
  'desert',
  'savanna',
  'tropical',
  'latin',
  'metropolis',
  'farEast',
] as const;
export type CityTheme = (typeof CITY_THEMES)[number];

const CODES: Readonly<Record<CityTheme, string>> = {
  brick: 'ENG SCO WAL NIR IE NL BE',
  central: 'DE AT CH CZ PL SK HU LU FR',
  mediterranean: 'ES IT PT GR CY MT AL IL',
  balkan: 'RS HR SI BA ME MK BG RO',
  nordic: 'SE NO DK FI IS EE LV LT',
  eastern: 'UA RU BY MD GE AM AZ KZ UZ TJ KG TM',
  desert: 'TR SA IR QA AE IQ JO BH KW OM LB SY EG MA TN DZ LY SD',
  savanna: 'ZA NG GH CI SN CM CD ML BF GN BJ TG GA CG AO MZ CV ZM ZW TZ KE UG ET RW BW NA MW MG',
  tropical: 'TH VN MY ID PH SG IN BD KH CR HN GT SV PA NI JM TT HT DO CU FJ PG SB VU NC PF',
  latin: 'BR AR CO CL UY EC PY PE BO VE MX',
  metropolis: 'US CA AU NZ',
  farEast: 'JP KR CN HK',
};

const themes = new Map(
  CITY_THEMES.flatMap((theme) => CODES[theme].split(' ').map((code) => [code, theme] as const)),
);

/** The look of the cities of a country, by its number in the world. */
export function cityTheme(country: number): CityTheme {
  const theme = themes.get(WORLD_COUNTRIES[country]?.code ?? '');
  if (!theme) throw new Error(`no city for country ${country}`);
  return theme;
}
