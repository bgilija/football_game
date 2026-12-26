import { commitProblems, commits, gitSucceeds } from './git.ts';

const all = commits('HEAD');
const owner = all[0]?.author;
if (!owner) throw new Error('the repository has no commits');

const hasRemote = gitSucceeds('rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main');
const fresh = hasRemote ? commits('origin/main..HEAD') : all;
for (const { hash, author, committer, message } of fresh) {
  console.log(`${hash.slice(0, 9)}  author ${author}  committer ${committer}`);
  console.log(message.replace(/^/gm, '    '), '\n');
}

let failed = false;
for (const commit of all) {
  for (const problem of commitProblems(commit, owner)) {
    failed = true;
    console.error(`${commit.hash.slice(0, 9)}: ${problem}`);
  }
}
console.log(`${fresh.length} new, ${all.length} checked: ${failed ? 'FAIL' : 'OK'}`);
process.exitCode = failed ? 1 : 0;
