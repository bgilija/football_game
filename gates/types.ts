export interface Threshold {
  readonly min?: number;
  readonly max?: number;
  /** Section of GAME_PLAN.md the number comes from. */
  readonly plan: string;
}

export type Thresholds = Readonly<Record<string, Threshold>>;

export interface Check {
  readonly id: string;
  readonly measured: string;
  readonly threshold: string;
  readonly ok: boolean;
  /** True for a measured balance or quality target, which BLOCKED.md may excuse. */
  readonly target?: boolean;
  /** Printed when the check does not pass. */
  readonly detail?: string;
}

export interface GateModule {
  run(): Promise<Check[]>;
}
