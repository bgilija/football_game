import { execFileSync } from 'node:child_process';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
import { appConfig } from './app.config.ts';
import { offline } from './tools/offline-plugin.ts';

/** The commit that is built, so that a tester can say which version he means. */
function buildName(): string {
  try {
    return execFileSync('git', ['show', '-s', '--format=%h · %cs', '--abbrev=7', 'HEAD'], {
      encoding: 'utf8',
    }).trim();
  } catch {
    return '';
  }
}

export default defineConfig(({ mode }) => ({
  // Relative addresses work in every folder of a website and inside of the app.
  base: './',
  define: { __BUILD__: JSON.stringify(buildName()) },
  plugins: [
    preact(),
    offline(),
    {
      name: 'app-config-html',
      transformIndexHtml: (html) =>
        html
          .replaceAll('%APP_TITLE%', appConfig.title)
          .replaceAll('%APP_THEME_COLOR%', appConfig.themeColor)
          // Written after the build, so Vite must not look for it.
          .replaceAll('%MANIFEST%', 'manifest.webmanifest'),
    },
  ],
  build: {
    chunkSizeWarningLimit: 2000, // Phaser alone is larger than the default limit
    // The physics lab exists in test builds only, never in the game itself.
    rolldownOptions: { input: mode === 'lab' ? ['index.html', 'lab.html'] : 'index.html' },
  },
  server: {
    port: 5173,
    // Generated pictures and test sites change all the time and are not part of the game.
    watch: { ignored: ['**/artifacts/**', '**/test-results/**', '**/dist/**'] },
  },
  preview: { port: 4173, strictPort: true },
}));
