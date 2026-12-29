/** All values are 1-100. Section 9.1 of the plan lists what each one changes. */
export interface Attributes {
  readonly pace: number;
  readonly stamina: number;
  readonly strength: number;
  readonly technique: number;
  readonly dribbling: number;
  readonly passing: number;
  readonly shooting: number;
  readonly vision: number;
  readonly composure: number;
  readonly defending: number;
}

export function evenAttributes(value: number): Attributes {
  return {
    pace: value,
    stamina: value,
    strength: value,
    technique: value,
    dribbling: value,
    passing: value,
    shooting: value,
    vision: value,
    composure: value,
    defending: value,
  };
}

/** Sprint speed without the ball, m/s. */
export function topSpeed(pace: number): number {
  return 6.8 + 0.026 * pace;
}

export function acceleration(pace: number): number {
  return 6 + 0.04 * pace;
}

/** Share of the sprint speed that remains with the ball at the feet. */
export function speedWithBall(dribbling: number): number {
  return 0.74 + 0.0015 * dribbling;
}

/** Share of the pressure that gets through to a player. An average one, with 50, feels all of it. */
export function nerves(composure: number): number {
  return 1.5 - 0.01 * composure;
}

/** How much easier a pass is to control than one of an average player, as a chance. */
export function cleanPass(passing: number): number {
  return (passing - 50) * 0.004;
}

/** Error with a ball from the air, compared with an average player. */
export function clumsiness(technique: number): number {
  return 1.4 - 0.008 * technique;
}

/** Advantage in a duel for the ball between bodies of different strength, as a chance. */
export function push(strength: number, rival: number): number {
  return (strength - rival) * 0.004;
}

/** Metres of room that somebody finds because he looked up in time. Negative for a poor eye. */
export function roomFromVision(vision: number): number {
  return (vision - 50) * 0.016;
}

/** How long opponents need to read what he does with the ball, compared with an average player. */
export function disguise(vision: number): number {
  return 0.65 + 0.007 * vision;
}

/** Speed of time while aiming: calm players get more of it. */
export function aimTimeScale(composure: number): number {
  return 0.3 - 0.0018 * composure;
}

/** Seconds of the flight that the aiming line shows. */
export function aimPreviewSeconds(technique: number): number {
  return 0.3 + 0.006 * technique;
}
