import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { appConfig } from '../app.config.ts';

/** Files that are not needed to play. */
const LEFT_OUT = /^(sw\.js|manifest\.webmanifest|lab\.html|assets\/lab-.*)$/;

export async function filesIn(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort();
}

/** What makes a phone offer to install the page. */
export const manifest = (name: string): string =>
  JSON.stringify(
    {
      name,
      short_name: name,
      start_url: './',
      scope: './',
      display: 'fullscreen',
      display_override: ['fullscreen', 'standalone'],
      orientation: 'portrait',
      background_color: appConfig.themeColor,
      theme_color: appConfig.themeColor,
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  );

/**
 * The service worker: it keeps every file of one version and answers only for these files, so that
 * other versions in folders below stay untouched. A new version waits until the person starts it or
 * all windows are closed, because the old one may still load a part of itself.
 */
const worker = (version: string, files: readonly string[]): string => `
const CACHE = 'game ' + self.registration.scope + ' ${version}';
const FILES = new Set(${JSON.stringify(files)}.map((file) => new URL(file, self.registration.scope).href));
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll([...FILES].map((url) => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('activate', (event) => {
  const mine = 'game ' + self.registration.scope + ' ';
  event.waitUntil(caches.keys().then((names) => Promise.all(
    names.filter((name) => name.startsWith(mine) && name !== CACHE).map((name) => caches.delete(name)),
  )).then(() => self.clients.claim()));
});
self.addEventListener('message', (event) => {
  if (event.data === 'start') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const page = url.href === self.registration.scope;
  const wanted = page ? new URL('index.html', url).href : url.href;
  if (event.request.method !== 'GET' || !FILES.has(wanted)) return;
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(wanted))
    .then((kept) => kept ?? fetch(event.request)));
});
`;

export async function writeOfflineFiles(folder: string, name: string): Promise<void> {
  const files = (await filesIn(folder)).filter((file) => !LEFT_OUT.test(file));
  const hash = createHash('sha256');
  for (const file of files) hash.update(file).update(await readFile(join(folder, file)));
  await writeFile(join(folder, 'manifest.webmanifest'), manifest(name));
  await writeFile(join(folder, 'sw.js'), worker(hash.digest('hex').slice(0, 12), files));
}

/** Makes the build a game that can be installed and played without a connection. */
export const offline = (): Plugin => {
  let folder = 'dist';
  return {
    name: 'offline',
    apply: 'build',
    configResolved: (config) => {
      folder = join(config.root, config.build.outDir);
    },
    closeBundle: () => writeOfflineFiles(folder, appConfig.title),
  };
};
