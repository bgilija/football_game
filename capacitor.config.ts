import type { CapacitorConfig } from '@capacitor/cli';
import { appConfig } from './app.config.ts';

const config: CapacitorConfig = {
  appId: appConfig.bundleId,
  appName: appConfig.title,
  webDir: 'dist',
  backgroundColor: appConfig.themeColor,
};

export default config;
