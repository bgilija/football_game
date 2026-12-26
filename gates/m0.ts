import { readFile } from 'node:fs/promises';
import { commitProblems, commits, git } from '../tools/git.ts';
import { loosened } from '../tools/gate-rules.ts';
import { runScript } from '../tools/run.ts';
import type { Check, Thresholds } from './types.ts';

const THRESHOLDS = 'gates/thresholds.json';

async function verify(): Promise<Check> {
  // Includes determinism in Node and Chromium and the lint rules that guard core.
  const { code, output } = await runScript('verify');
  return {
    id: 'verify',
    measured: `exit ${code}`,
    threshold: 'exit 0',
    ok: code === 0,
    detail: output,
  };
}

function history(): Check {
  const all = commits('HEAD');
  const owner = all[0]?.author ?? '';
  const problems = all.flatMap((commit) =>
    commitProblems(commit, owner).map((problem) => `${commit.hash.slice(0, 9)} ${problem}`),
  );
  return {
    id: 'clean commit history',
    measured: `${problems.length} problems in ${all.length}`,
    threshold: '0 problems',
    ok: all.length > 0 && problems.length === 0,
    detail: problems.join('\n'),
  };
}

async function thresholds(): Promise<Check> {
  const current = JSON.parse(await readFile(THRESHOLDS, 'utf8')) as Thresholds;
  const versions = git('log', '--format=%H', '--', THRESHOLDS).split('\n').filter(Boolean);
  const problems = new Set(
    versions.flatMap((hash) =>
      loosened(JSON.parse(git('show', `${hash}:${THRESHOLDS}`)) as Thresholds, current),
    ),
  );
  return {
    id: 'thresholds never loosened',
    measured: `${problems.size} changed in ${versions.length} versions`,
    threshold: '0 changed',
    ok: versions.length > 0 && problems.size === 0,
    detail: [...problems].join('\n'),
  };
}

function published(): Check {
  const dirty = git('status', '--porcelain');
  const same =
    git('rev-parse', 'HEAD') === git('ls-remote', 'origin', 'refs/heads/main').split('\t')[0];
  return {
    id: 'clean tree, pushed to main',
    measured: `${dirty ? 'dirty' : 'clean'}, ${same ? 'pushed' : 'not pushed'}`,
    threshold: 'clean, pushed',
    ok: !dirty && same,
    detail: dirty,
  };
}

async function ci(): Promise<Check> {
  const head = git('rev-parse', 'HEAD');
  const repo = /github\.com[/:](.+?)(?:\.git)?$/.exec(git('remote', 'get-url', 'origin'))?.[1];
  const token = process.env.GITHUB_TOKEN;
  const response = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${head}`,
    { headers: token ? { authorization: `Bearer ${token}` } : {} },
  );
  let measured = `HTTP ${response.status}`;
  if (response.ok) {
    const { workflow_runs: runs } = (await response.json()) as {
      workflow_runs: { status: string; conclusion: string | null }[];
    };
    measured = runs[0] ? (runs[0].conclusion ?? runs[0].status) : 'no run for HEAD';
  }
  return { id: 'CI on HEAD', measured, threshold: 'success', ok: measured === 'success' };
}

export async function run(): Promise<Check[]> {
  return Promise.all([verify(), history(), thresholds(), published(), ci()]);
}
