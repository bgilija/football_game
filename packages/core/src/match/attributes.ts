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

/** Speed of time while aiming: calm players get more of it. */
export function aimTimeScale(composure: number): number {
  return 0.3 - 0.0018 * composure;
}

/** Seconds of the flight that the aiming line shows. */
export function aimPreviewSeconds(technique: number): number {
  return 0.3 + 0.006 * technique;
}
