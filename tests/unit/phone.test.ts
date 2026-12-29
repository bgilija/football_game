import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { appConfig } from '../../app.config.ts';
import packageJson from '../../package.json' with { type: 'json' };
import { writeOfflineFiles } from '../../tools/offline-plugin.ts';
import { page } from '../../tools/site-page.ts';

it('gives the Android project the name, id and version of the app', async () => {
  const app = 'android/app';
  const strings = await readFile(`${app}/src/main/res/values/strings.xml`, 'utf8');
  expect(strings).toContain(`<string name="app_name">${appConfig.title}</string>`);
  const gradle = await readFile(`${app}/build.gradle`, 'utf8');
  expect(gradle).toContain(`applicationId "${appConfig.bundleId}"`);
  expect(packageJson.version).toBe(appConfig.version);
});

it('keeps every file for playing offline, and starts anew when one of them changes', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'offline-'));
  try {
    await writeFile(join(folder, 'index.html'), 'one');
    await writeOfflineFiles(folder, 'Game abc');
    const first = await readFile(join(folder, 'sw.js'), 'utf8');
    expect(first).toContain('"index.html"');
    // The worker must not keep itself, or it could never be replaced.
    expect(first).not.toContain('"sw.js"');
    await writeOfflineFiles(folder, 'Game abc');
    expect(await readFile(join(folder, 'sw.js'), 'utf8')).toBe(first);
    await writeFile(join(folder, 'index.html'), 'two');
    await writeOfflineFiles(folder, 'Game abc');
    expect(await readFile(join(folder, 'sw.js'), 'utf8')).not.toBe(first);
    expect(await readFile(join(folder, 'manifest.webmanifest'), 'utf8')).toContain('Game abc');
  } finally {
    await rm(folder, { recursive: true });
  }
});

it('lists versions and writes commit messages as plain text', () => {
  const version = { date: '2026-12-29T20:00:00+01:00', title: 'fix: <b>&', number: 7 };
  const html = page([
    { ...version, id: 'aaaaaaa', apk: true, signed: true },
    { ...version, id: 'bbbbbbb', number: 6, apk: false, signed: false },
  ]);
  expect(html).toContain('apk/pixel-career-7.apk');
  expect(html).toContain('href="v/bbbbbbb/"');
  expect(html).not.toContain('<b>');
});
