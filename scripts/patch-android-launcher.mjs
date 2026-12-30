import fs from 'node:fs';
import path from 'node:path';

const androidMainDir = path.resolve(process.cwd(), 'android', 'app', 'src', 'main');
const manifestPath = path.join(androidMainDir, 'AndroidManifest.xml');

if (!fs.existsSync(manifestPath)) {
  console.error(`AndroidManifest.xml not found at: ${manifestPath}`);
  console.error('Run "npx cap add android" before running this script.');
  process.exit(1);
}

let manifest = fs.readFileSync(manifestPath, 'utf8');

// 1. Add useful automotive permissions (idempotent)
const permissions = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.WAKE_LOCK',
  'android.permission.MODIFY_AUDIO_SETTINGS',
];

for (const perm of permissions) {
  if (!manifest.includes(perm)) {
    const tag = `    <uses-permission android:name="${perm}" />\n`;
    manifest = manifest.replace('</manifest>', `${tag}</manifest>`);
  }
}

// 2. Lock activity to sensorLandscape & allow registering as Android Home Launcher
if (!manifest.includes('android:screenOrientation=')) {
  manifest = manifest.replace(
    /<activity([\s\S]*?)android:name="\.MainActivity"/,
    '<activity$1android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"',
  );
}

if (!manifest.includes('android.intent.category.HOME')) {
  const homeCategory =
    '                <category android:name="android.intent.category.HOME" />\n' +
    '                <category android:name="android.intent.category.DEFAULT" />';
  manifest = manifest.replace(
    '<category android:name="android.intent.category.LAUNCHER" />',
    `<category android:name="android.intent.category.LAUNCHER" />\n${homeCategory}`,
  );
}

// 3. Ensure dark background and hardware acceleration on <application>
if (!manifest.includes('android:hardwareAccelerated=')) {
  manifest = manifest.replace(
    '<application',
    '<application\n        android:hardwareAccelerated="true"',
  );
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('Patched AndroidManifest.xml with Home Launcher intent filter, landscape lock, and permissions.');

// 4. Patch MainActivity.java for immersive fullscreen & keep-screen-on on car head units
const javaDir = path.join(androidMainDir, 'java');
function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const mainActivityPath = findMainActivity(javaDir);
if (mainActivityPath) {
  let java = fs.readFileSync(mainActivityPath, 'utf8');
  if (!java.includes('FLAG_KEEP_SCREEN_ON')) {
    java = java.replace(
      'import com.getcapacitor.BridgeActivity;',
      [
        'import android.os.Bundle;',
        'import android.view.View;',
        'import android.view.WindowManager;',
        'import com.getcapacitor.BridgeActivity;',
      ].join('\n'),
    );
    java = java.replace(
      /public class MainActivity extends BridgeActivity\s*\{[\s\S]*?\}/,
      `public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUI();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUI();
        }
    }

    private void hideSystemUI() {
        View decorView = getWindow().getDecorView();
        decorView.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }
}`,
    );
    fs.writeFileSync(mainActivityPath, java, 'utf8');
    console.log(`Patched ${mainActivityPath} for immersive fullscreen and keep-screen-on.`);
  }
}

// 5. Ensure launcher icon copies from public/pwa-512x512.png notice
const iconSrc = path.resolve(process.cwd(), 'public', 'pwa-512x512.png');
const drawableDir = path.join(androidMainDir, 'res', 'drawable');
if (fs.existsSync(iconSrc) && fs.existsSync(drawableDir)) {
  fs.copyFileSync(iconSrc, path.join(drawableDir, 'vanguard_icon.png'));
  console.log('Copied Vanguard icon to res/drawable/vanguard_icon.png');
}
