import { describe, expect, it } from 'vitest';
import { evaluate, loosened, measure, readExceptions } from '../../tools/gate-rules.ts';
import { commitProblems } from '../../tools/git.ts';

const owner = 'Owner <owner@example.com>';
const commit = { hash: 'abc', author: owner, committer: owner, message: 'feat: add ball' };

describe('commit rules', () => {
  it('accepts owner commits and tool settings paths', () => {
    expect(commitProblems(commit, owner)).toEqual([]);
    const paths = { ...commit, message: 'chore: edit .claude/settings.json' };
    expect(commitProblems(paths, owner)).toEqual([]);
  });

  it.each([
    'CO-AUTHORED-BY: X <x@y.z>',
    'see https://claude.ai/code',
    'Anthropic',
    'Generated with X',
  ])('rejects %j', (message) => {
    expect(commitProblems({ ...commit, message }, owner)).not.toEqual([]);
  });

  it('rejects another author or committer', () => {
    expect(commitProblems({ ...commit, committer: 'Bot <b@b.b>' }, owner)).toHaveLength(1);
    expect(commitProblems({ ...commit, author: 'Bot <b@b.b>' }, owner)).toHaveLength(1);
  });
});

describe('gate rules', () => {
  const limit = { min: 10, max: 20, plan: 'x' };

  it('measures inclusive limits and never accepts NaN', () => {
    expect(measure('a', 10, limit).ok).toBe(true);
    expect(measure('a', 20.1, limit).ok).toBe(false);
    expect(measure('a', NaN, limit).ok).toBe(false);
  });

  it('excuses only documented measured targets', () => {
    const listed = readExceptions(
      '- [exception] M2 a: best 9, three approaches\n- [exception] M0 b:\n',
    );
    expect([...listed]).toEqual(['M2 a']);
    const target = { ...measure('M2 a', 9, limit) };
    expect(evaluate([target], listed).verdict).toBe('PASS_WITH_EXCEPTIONS');
    expect(evaluate([target], new Set()).verdict).toBe('FAIL');
    expect(evaluate([{ ...target, target: false }], listed).verdict).toBe('FAIL');
    expect(evaluate([], listed).verdict).toBe('FAIL');
  });

  it('detects removed and loosened thresholds but allows stricter ones', () => {
    expect(loosened({ a: limit }, { a: { min: 11, max: 19, plan: 'x' } })).toEqual([]);
    expect(loosened({ a: limit }, { a: { min: 9, max: 20, plan: 'x' } })).toHaveLength(1);
    expect(loosened({ a: limit }, { a: { min: 10, plan: 'x' } })).toHaveLength(1);
    expect(loosened({ a: limit }, {})).toHaveLength(1);
  });
});
