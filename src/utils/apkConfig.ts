export interface ApkPackageOptions {
  appId: string;
  appName: string;
  asHomeLauncher: boolean;
  keepScreenOn: boolean;
  landscapeLock: boolean;
}

export const DEFAULT_APK_OPTIONS: ApkPackageOptions = {
  appId: 'com.vanguard.carlauncher',
  appName: 'Vanguard',
  asHomeLauncher: true,
  keepScreenOn: true,
  landscapeLock: true,
};

const ANDROID_ID_REGEX = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i;

export function sanitizePackageId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
  if (ANDROID_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return DEFAULT_APK_OPTIONS.appId;
}

export function isValidPackageId(raw: string): boolean {
  return ANDROID_ID_REGEX.test(raw.trim());
}

export function generateCapacitorConfig(options: ApkPackageOptions): string {
  const safeId = sanitizePackageId(options.appId);
  const safeName = (options.appName.trim() || DEFAULT_APK_OPTIONS.appName).replace(/'/g, "\\'");

  return `const config = {
  appId: '${safeId}',
  appName: '${safeName}',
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
`;
}

export function generateApkBuildCommand(options: ApkPackageOptions): string {
  const steps = [
    'npm install --legacy-peer-deps',
    'npm run build',
    'npm install --no-save --legacy-peer-deps @capacitor/core @capacitor/cli @capacitor/android',
    'npx cap add android',
  ];
  if (options.asHomeLauncher || options.keepScreenOn || options.landscapeLock) {
    steps.push('node scripts/patch-android-launcher.mjs');
  }
  steps.push('npx cap sync android', 'cd android && ./gradlew assembleDebug');
  return steps.join(' && ');
}

export function generatePatchScript(options: ApkPackageOptions): string {
  const orientationLine = options.landscapeLock
    ? `  manifest = manifest.replace(/<activity([^>]*?)android:name="\\.MainActivity"/, '<activity$1android:name=".MainActivity"\\n            android:screenOrientation="sensorLandscape"');\n`
    : '';
  const homeFilterBlock = options.asHomeLauncher
    ? `  if (!manifest.includes('android.intent.category.HOME')) {
    manifest = manifest.replace(
      '<category android:name="android.intent.category.LAUNCHER" />',
      '<category android:name="android.intent.category.LAUNCHER" />\\n                <category android:name="android.intent.category.HOME" />\\n                <category android:name="android.intent.category.DEFAULT" />',
    );
  }\n`
    : '';
  const keepScreenOnLine = options.keepScreenOn
    ? '        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);\n'
    : '';

  return `import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.resolve(process.cwd(), 'android/app/src/main/AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');
${orientationLine}${homeFilterBlock}fs.writeFileSync(manifestPath, manifest, 'utf8');
// MainActivity keep-screen-on: ${options.keepScreenOn ? 'enabled' : 'disabled'}
${keepScreenOnLine ? `// Add inside onCreate():\n// ${keepScreenOnLine.trim()}` : '// Standard screen timeout'}
`;
}

export function generateGitHubWorkflowYml(options: ApkPackageOptions): string {
  const safeName = (options.appName.trim() || 'Vanguard')
    .replace(/[^a-zA-Z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Vanguard';

  return `name: Build ${safeName} Android APK

on:
  workflow_dispatch:
  push:
    branches: [main, master]

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21
      - uses: android-actions/setup-android@v3
      - run: npm install --legacy-peer-deps
      - run: npm run build
      - run: |
          npm install --no-save --legacy-peer-deps @capacitor/core @capacitor/cli @capacitor/android
          rm -rf android
          npx cap add android
          ${options.asHomeLauncher || options.keepScreenOn || options.landscapeLock ? 'node scripts/patch-android-launcher.mjs' : '# skip launcher patch'}
          npx cap sync android
      - working-directory: android
        run: chmod +x gradlew && ./gradlew assembleDebug --no-daemon
      - run: cp android/app/build/outputs/apk/debug/app-debug.apk ${safeName}-debug.apk
      - uses: actions/upload-artifact@v4
        with:
          name: ${safeName}-APK
          path: ${safeName}-debug.apk
          retention-days: 30
`;
}

export function getSuggestedApkFilename(appName: string): string {
  const slug = appName
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'Vanguard'}-debug.apk`;
}
