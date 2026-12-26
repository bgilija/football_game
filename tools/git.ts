import { execFileSync } from 'node:child_process';

export function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 }).trimEnd();
}

export function gitSucceeds(...args: string[]): boolean {
  try {
    execFileSync('git', args, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export interface Commit {
  readonly hash: string;
  readonly author: string;
  readonly committer: string;
  readonly message: string;
}

export function commits(range: string): Commit[] {
  const output = git('log', '--reverse', '--format=%H%x1f%an <%ae>%x1f%cn <%ce>%x1f%B%x1e', range);
  return output
    .split('\x1e')
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [hash = '', author = '', committer = '', message = ''] = record.split('\x1f');
      return { hash, author, committer, message: message.trim() };
    });
}

/** Problems with attribution: every commit must belong to the repository owner. */
export function commitProblems(commit: Commit, owner: string): string[] {
  const problems: string[] = [];
  if (commit.author !== owner) problems.push(`author is ${commit.author}`);
  if (commit.committer !== owner) problems.push(`committer is ${commit.committer}`);
  const text = `${commit.author}\n${commit.committer}\n${commit.message}`
    .toLowerCase()
    .replace(/\S*\.claude\/\S*/g, ''); // file paths are allowed
  for (const word of ['claude', 'anthropic', 'co-authored-by', 'generated with']) {
    if (text.includes(word)) problems.push(`contains "${word}"`);
  }
  return problems;
}
