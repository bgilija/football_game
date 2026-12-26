import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
import { appConfig } from './app.config.ts';

export default defineConfig({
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
  server: { port: 5173 },
  preview: { port: 4173, strictPort: true },
});
