import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { appConfig } from '../app.config.ts';
import { page, type Version } from './site-page.ts';
import { writeOfflineFiles } from './offline-plugin.ts';

/**
 * Puts the website together, `node tools/site.ts <apk> <signed>`: the present build from `dist` in the
 * root, older versions in `v/<commit>`, and a page that lists them. Older versions wait in
 * `artifacts/versions`, which the workflow keeps between its runs.
 */
const KEPT = 20;
const store = 'artifacts/versions';
const site = 'artifacts/site';
const [, , apk, signed] = process.argv;

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim();

const id = git('rev-parse', '--short=7', 'HEAD');
const version: Version = {
  id,
  date: git('show', '-s', '--format=%cI', 'HEAD'),
  title: git('show', '-s', '--format=%s', 'HEAD'),
  number: Number(git('rev-list', '--count', 'HEAD')),
  apk: apk !== undefined && existsSync(apk),
  signed: signed === 'true',
};

const own = join(store, id);
await rm(own, { recursive: true, force: true });
await mkdir(own, { recursive: true });
await cp('dist', join(own, 'web'), { recursive: true });
// An installed older version has a name of its own, so that it is not taken for the newest.
await writeOfflineFiles(join(own, 'web'), `${appConfig.title} ${id}`);
if (apk && version.apk) await cp(apk, join(own, 'game.apk'));
await writeFile(join(own, 'version.json'), JSON.stringify(version));

const versions = (
  await Promise.all(
    (await readdir(store)).map(
      async (name) =>
        JSON.parse(await readFile(join(store, name, 'version.json'), 'utf8')) as Version,
    ),
  )
).sort((a, b) => b.number - a.number);
for (const old of versions.slice(KEPT)) await rm(join(store, old.id), { recursive: true });

await rm(site, { recursive: true, force: true });
await mkdir(site, { recursive: true });
await cp('dist', site, { recursive: true });
const shown = versions.slice(0, KEPT);
for (const each of shown) {
  const from = join(store, each.id);
  await cp(join(from, 'web'), join(site, 'v', each.id), { recursive: true });
  if (each.apk) {
    await cp(join(from, 'game.apk'), join(site, 'apk', `pixel-career-${each.number}.apk`));
  }
}
await writeFile(join(site, 'versions.html'), page(shown));
console.log(`${shown.length} versions, the newest is ${id}`);
