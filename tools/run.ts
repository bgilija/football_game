import { spawn } from 'node:child_process';

export interface RunResult {
  readonly code: number;
  readonly output: string;
  readonly seconds: number;
}

/** Runs an npm script from this repository and captures its output. */
export function runScript(script: string): Promise<RunResult> {
  const started = performance.now();
  return new Promise((resolve, reject) => {
    // Script names are constants in this repository, so the shell is safe here.
    const child = spawn(`npm run --silent ${script}`, { shell: true });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code: code ?? 1, output, seconds: (performance.now() - started) / 1000 });
    });
  });
}
