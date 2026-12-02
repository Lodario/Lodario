import type { CapacitorConfig } from '@capacitor/cli';
import { NATIVE_APP_ENTRY, NATIVE_APP_USER_AGENT } from './lib/native-app';

const config: CapacitorConfig = {
  appId: 'com.lodario.app',
  appName: 'Lodario',
  backgroundColor: '#000000',
  appendUserAgent: NATIVE_APP_USER_AGENT,
  webDir: 'native-shell',
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
      hidden: false,
    },
  },
  server: {
    url: `https://lodario.app${NATIVE_APP_ENTRY}`,
    cleartext: false,
    errorPath: 'offline.html'
  }
};

export default config;
