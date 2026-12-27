import { fileURLToPath } from 'node:url';
import { build } from 'vite';

/** Bundles a module of this folder on its own, so nothing test-only ships with the game. */
export async function bundle(file: string, name: string): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: { entry: fileURLToPath(new URL(file, import.meta.url)), name, formats: ['iife'] },
    },
  });
  const output = Array.isArray(result) ? result[0] : result;
  if (!output || !('output' in output)) throw new Error('unexpected build result');
  return `${output.output[0].code};globalThis.${name} = ${name};`;
}
