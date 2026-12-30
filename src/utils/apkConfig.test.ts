import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_APK_OPTIONS,
  generateApkBuildCommand,
  generateCapacitorConfig,
  generateGitHubWorkflowYml,
  generatePatchScript,
  getSuggestedApkFilename,
  isValidPackageId,
  sanitizePackageId,
} from './apkConfig';

test('validates and sanitizes Android package IDs', () => {
  assert.equal(isValidPackageId('com.vanguard.carlauncher'), true);
  assert.equal(isValidPackageId('org.my_car.hud2'), true);
  assert.equal(isValidPackageId('invalid'), false);
  assert.equal(isValidPackageId('123.bad.id'), false);
  assert.equal(isValidPackageId(''), false);

  assert.equal(sanitizePackageId('  COM.Vanguard.App! '), 'com.vanguard.app');
  assert.equal(sanitizePackageId('bad'), DEFAULT_APK_OPTIONS.appId);
});

test('generates valid Capacitor JSON config', () => {
  const output = generateCapacitorConfig({
    ...DEFAULT_APK_OPTIONS,
    appId: 'com.thai.vanguard',
    appName: "Driver's HUD",
  });
  const parsed = JSON.parse(output);

  assert.equal(parsed.appId, 'com.thai.vanguard');
  assert.equal(parsed.appName, "Driver's HUD");
  assert.equal(parsed.webDir, 'dist');
  assert.equal(parsed.server.androidScheme, 'https');
});

test('build command includes patch script only when native launcher tweaks enabled', () => {
  const withPatch = generateApkBuildCommand(DEFAULT_APK_OPTIONS);
  assert.ok(withPatch.includes('@capacitor/cli@7'));
  assert.ok(withPatch.includes('node scripts/patch-android-launcher.mjs'));
  assert.ok(withPatch.includes('./gradlew assembleDebug'));

  const withoutPatch = generateApkBuildCommand({
    ...DEFAULT_APK_OPTIONS,
    asHomeLauncher: false,
    keepScreenOn: false,
    landscapeLock: false,
  });
  assert.equal(withoutPatch.includes('patch-android-launcher.mjs'), false);
});

test('patch script toggles HOME category and orientation based on options', () => {
  const enabled = generatePatchScript(DEFAULT_APK_OPTIONS);
  assert.ok(enabled.includes('android.intent.category.HOME'));
  assert.ok(enabled.includes('sensorLandscape'));
  assert.ok(enabled.includes('FLAG_KEEP_SCREEN_ON'));

  const disabled = generatePatchScript({
    ...DEFAULT_APK_OPTIONS,
    asHomeLauncher: false,
    keepScreenOn: false,
    landscapeLock: false,
  });
  assert.equal(disabled.includes('android.intent.category.HOME'), false);
  assert.equal(disabled.includes('sensorLandscape'), false);
  assert.equal(disabled.includes('FLAG_KEEP_SCREEN_ON'), false);
});

test('generates GitHub workflow YAML and safe APK filename', () => {
  const yml = generateGitHubWorkflowYml({
    ...DEFAULT_APK_OPTIONS,
    appName: 'Vanguard Pro!',
  });
  assert.ok(yml.includes('ubuntu-24.04'));
  assert.ok(yml.includes('@capacitor/cli@7'));
  assert.ok(yml.includes('Vanguard-Pro-debug.apk'));
  assert.ok(yml.includes('actions/upload-artifact@v4'));
  assert.equal(getSuggestedApkFilename('Vanguard Pro!'), 'Vanguard-Pro-debug.apk');
  assert.equal(getSuggestedApkFilename('   '), 'Vanguard-debug.apk');
});
