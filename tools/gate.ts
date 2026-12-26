import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import type { Check, GateModule } from '../gates/types.ts';
import { evaluate, readExceptions, type Row } from './gate-rules.ts';

const requested = /^M(\d{1,2})$/.exec(process.argv[2] ?? '')?.[1];
if (requested === undefined || Number(requested) > 14) {
  console.error('usage: npm run gate -- M<0-14>');
  process.exit(2);
}
const last = Number(requested);

const checks: Check[] = [];
for (let milestone = 0; milestone <= last; milestone++) {
  const file = new URL(`../gates/m${milestone}.ts`, import.meta.url);
  if (existsSync(file)) {
    const module = (await import(file.href)) as GateModule;
    checks.push(
      ...(await module.run()).map((check) => ({ ...check, id: `M${milestone} ${check.id}` })),
    );
  } else {
    checks.push({
      id: `M${milestone} gate exists`,
      measured: 'missing',
      threshold: 'script',
      ok: false,
    });
  }
}

const exceptions = readExceptions(await readFile('docs/BLOCKED.md', 'utf8'));
const { rows, verdict } = evaluate(checks, exceptions);

const print = (columns: readonly string[]): void => {
  console.log(columns.map((text, i) => text.padEnd([44, 34, 34, 0][i] ?? 0)).join('  '));
};
print(['CHECK', 'MEASURED', 'THRESHOLD', 'RESULT']);
for (const row of rows) print([row.id, row.measured, row.threshold, row.result]);
for (const { id, detail, result } of rows as readonly Row[]) {
  if (result !== 'pass' && detail) console.log(`\n--- ${id} ---\n${detail}`);
}
await mkdir('artifacts/gates', { recursive: true });
await writeFile(`artifacts/gates/M${last}.json`, `${JSON.stringify({ verdict, rows }, null, 2)}\n`);
console.log(`GATE M${last}: ${verdict}`);
process.exitCode = verdict === 'FAIL' ? 1 : 0;
