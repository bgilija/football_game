import { runScript } from './run.ts';

// The checks do not depend on each other, so they run at the same time.
const scripts = ['lint', 'typecheck', 'test', 'check:commits', 'build', 'e2e'];
const results = await Promise.all(
  scripts.map(async (script) => ({ script, ...(await runScript(script)) })),
);

for (const { script, code, output } of results) {
  if (code !== 0) console.log(`\n--- ${script} ---\n${output}`);
}
for (const { script, code, seconds } of results) {
  console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${script} (${seconds.toFixed(1)} s)`);
}
const passed = results.every(({ code }) => code === 0);
console.log(`VERIFY: ${passed ? 'PASS' : 'FAIL'}`);
process.exitCode = passed ? 0 : 1;
