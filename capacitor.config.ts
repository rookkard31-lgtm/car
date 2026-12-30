// Capacitor configuration for packaging Vanguard Car Launcher as an Android APK.
// Note: @capacitor/cli is installed in CI or locally during APK build so the web app stays lightweight.
const config = {
  appId: 'com.vanguard.carlauncher',
  appName: 'Vanguard',
  webDir: 'dist',
  backgroundColor: '#0B0D0F',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#0B0D0F',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
