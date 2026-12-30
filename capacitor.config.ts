import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.ayushcode303.asciiclick',
  appName: 'ASCII-CLICK',
  webDir: 'dist',
  backgroundColor: '#080907',
  android: {
    allowMixedContent: false,
    backgroundColor: '#080907',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 600,
      backgroundColor: '#080907',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#080907',
      overlaysWebView: false,
    },
  },
};

export default config;
