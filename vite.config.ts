import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
import { appConfig } from './app.config.ts';

export default defineConfig(({ mode }) => ({
  plugins: [
    preact(),
    {
      name: 'app-config-html',
      transformIndexHtml: (html) =>
        html
          .replaceAll('%APP_TITLE%', appConfig.title)
          .replaceAll('%APP_THEME_COLOR%', appConfig.themeColor),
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
