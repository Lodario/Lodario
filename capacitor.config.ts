import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lodario.app',
  appName: 'Lodario',
  backgroundColor: '#000000',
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
    url: 'https://lodario.app/app',
    cleartext: false,
    errorPath: 'offline.html'
  }
};

export default config;
