/** Placeholder colours until the 48-colour palette of M10. */
export const COLOR = {
  grass: 0x2f6b3c,
  grassLight: 0x347548,
  grassDark: 0x285c35,
  grassTorn: 0x4a5a30,
  chalk: 0xf4f1de,
  white: 0xffffff,
  night: 0x14251c,
  gold: 0xf2c14e,
  orange: 0xf08a3c,
  net: 0xb9c9b4,
  red: 0xd1495b,
  redDark: 0x9c2f45,
  blue: 0x3d6fd6,
  blueDark: 0x284a9c,
  track: 0x7a4a3a,
  concrete: 0x4d5a5e,
  concreteDark: 0x353f44,
} as const;

export function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}
