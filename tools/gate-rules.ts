import type { Check, Threshold, Thresholds } from '../gates/types.ts';

export interface Row extends Check {
  readonly result: 'pass' | 'EXCEPTION' | 'FAIL';
}

/** Ids accepted as exceptions: lines like "- [exception] M2 penalty.top: reason". */
export function readExceptions(markdown: string): Set<string> {
  return new Set([...markdown.matchAll(/^- \[exception\] ([^:\n]+): \S/gm)].map((m) => m[1] ?? ''));
}

export function evaluate(
  checks: readonly Check[],
  exceptions: ReadonlySet<string>,
): { rows: Row[]; verdict: 'PASS' | 'PASS_WITH_EXCEPTIONS' | 'FAIL' } {
  const rows = checks.map((check): Row => {
    // Only measured targets may be excused. Broken tests and history never are.
    const excused = check.target === true && exceptions.has(check.id);
    return { ...check, result: check.ok ? 'pass' : excused ? 'EXCEPTION' : 'FAIL' };
  });
  const has = (result: Row['result']): boolean => rows.some((row) => row.result === result);
  const verdict =
    rows.length === 0 || has('FAIL') ? 'FAIL' : has('EXCEPTION') ? 'PASS_WITH_EXCEPTIONS' : 'PASS';
  return { rows, verdict };
}

/** Compares a measured value with its entry in gates/thresholds.json. */
export function measure(id: string, value: number, threshold: Threshold): Check {
  const { min = -Infinity, max = Infinity } = threshold;
  const limits = [
    threshold.min === undefined ? '' : `>= ${min}`,
    threshold.max === undefined ? '' : `<= ${max}`,
  ];
  return {
    id,
    measured: String(Number(value.toFixed(4))),
    threshold: limits.filter(Boolean).join(' and '),
    ok: value >= min && value <= max,
    target: true,
  };
}

/** Thresholds that became easier than in an earlier version, or disappeared. */
export function loosened(earlier: Thresholds, current: Thresholds): string[] {
  return Object.entries(earlier).flatMap(([id, old]) => {
    const now = current[id];
    if (!now) return [`${id} was removed`];
    const minDropped = old.min !== undefined && (now.min === undefined || now.min < old.min);
    const maxRaised = old.max !== undefined && (now.max === undefined || now.max > old.max);
    return minDropped || maxRaised ? [`${id} was loosened`] : [];
  });
}
