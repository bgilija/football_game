import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function errors(code: string, file = 'packages/core/src/sample.ts'): Promise<number> {
  const [result] = await eslint.lintText(code, { filePath: file });
  return result?.errorCount ?? 0;
}

describe('core boundary', () => {
  it.each([
    `import Phaser from 'phaser';\nexport const x = Phaser;\n`,
    `import { h } from 'preact';\nexport const x = h;\n`,
    `import { readFileSync } from 'node:fs';\nexport const x = readFileSync;\n`,
    `import { x } from '@pk/ui';\nexport { x };\n`,
    `import { x } from '../../ui/src/index.ts';\nexport { x };\n`,
    `export { x } from '../../../app.config.ts';\n`,
    `export const x = () => import('phaser');\n`,
    `export const x = document.title;\n`,
    `export const x = Date.now();\n`,
    `export const x = new Date();\n`,
    `export const x = performance.now();\n`,
    `export const x = Math.random();\n`,
    `export const x = Math['random']();\n`,
    `const { random } = Math;\nexport const x = random();\n`,
    `export const x = Math.sin(1);\n`,
    `export const x = (a: number) => a ** 0.5;\n`,
  ])('rejects %j', async (code) => {
    expect(await errors(code)).toBeGreaterThan(0);
  });

  it('accepts clean core code and leaves other packages alone', async () => {
    const clean = `import { Rng } from './rng.ts';\nexport const x = Math.sqrt(Rng.fromSeed(1).float());\n`;
    expect(await errors(clean)).toBe(0);
    expect(await errors(`export const x = Date.now();\n`, 'packages/game/src/sample.ts')).toBe(0);
  });
});
