import fs from 'node:fs';
import path from 'node:path';
import {transformCssForLegacyWebView} from './compat-css.mjs';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');
const androidMainDir = path.join(androidDir, 'app', 'src', 'main');
const manifestPath = path.join(androidMainDir, 'AndroidManifest.xml');

if (!fs.existsSync(manifestPath)) {
  console.error(`AndroidManifest.xml not found at: ${manifestPath}`);
  console.error('Run "npx cap add android" before running this script.');
  process.exit(1);
}

// Read appId from capacitor.config.json (fallback to default)
let appId = 'com.vanguard.carlauncher';
const capConfigPath = path.join(rootDir, 'capacitor.config.json');
if (fs.existsSync(capConfigPath)) {
  try {
    const capCfg = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
    if (capCfg && typeof capCfg.appId === 'string' && capCfg.appId.includes('.')) {
      appId = capCfg.appId.trim();
    }
  } catch {
    console.warn('Could not parse capacitor.config.json; using default appId.');
  }
}

const packageDir = path.join(androidMainDir, 'java', ...appId.split('.'));
fs.mkdirSync(packageDir, {recursive: true});

// 1. Patch AndroidManifest.xml with permissions, <queries>, Home Launcher, and DimmerOverlayService
let manifest = fs.readFileSync(manifestPath, 'utf8');

const permissions = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.WAKE_LOCK',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.WRITE_SETTINGS',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.READ_MEDIA_AUDIO',
];

for (const perm of permissions) {
  if (!manifest.includes(perm)) {
    const tag = `    <uses-permission android:name="${perm}" />\n`;
    manifest = manifest.replace('</manifest>', `${tag}</manifest>`);
  }
}

if (!manifest.includes('android.permission.READ_EXTERNAL_STORAGE')) {
  const readLegacyTag =
    '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n';
  manifest = manifest.replace('</manifest>', `${readLegacyTag}</manifest>`);
}

// Android 11+ package visibility for listing & launching installed apps on the car head unit
if (!manifest.includes('<queries>')) {
  const queriesBlock = `    <queries>
        <intent>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent>
    </queries>\n`;
  manifest = manifest.replace('</manifest>', `${queriesBlock}</manifest>`);
}

// Lock activity to sensorLandscape & singleTask for proper Home Launcher behavior
if (!manifest.includes('android:screenOrientation=')) {
  manifest = manifest.replace(
    /<activity([\s\S]*?)android:name="\.MainActivity"/,
    '<activity$1android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"',
  );
}
if (!manifest.includes('android:launchMode=')) {
  manifest = manifest.replace(
    /<activity([\s\S]*?)android:name="\.MainActivity"/,
    '<activity$1android:name=".MainActivity"\n            android:launchMode="singleTask"',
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

if (!manifest.includes('android:hardwareAccelerated=')) {
  manifest = manifest.replace(
    '<application',
    '<application\n        android:hardwareAccelerated="true"',
  );
}
if (!manifest.includes('android:requestLegacyExternalStorage=')) {
  manifest = manifest.replace(
    '<application',
    '<application\n        android:requestLegacyExternalStorage="true"',
  );
}

// Register system-wide DimmerOverlayService (Android 14+ specialUse FGS compliant)
if (!manifest.includes('DimmerOverlayService')) {
  const serviceBlock = `        <service
            android:name=".DimmerOverlayService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Car head unit night dimmer screen overlay" />
        </service>\n`;
  manifest = manifest.replace('</application>', `${serviceBlock}    </application>`);
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('Patched AndroidManifest.xml (permissions, queries, HOME launcher, DimmerOverlayService).');

// 2. Write DimmerOverlayService.java (system-wide screen dimmer overlay over Maps/YouTube/CarPlay)
const dimmerServiceSource = `package ${appId};

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.IBinder;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class DimmerOverlayService extends Service {
    public static final String ACTION_UPDATE = "${appId}.DIMMER_UPDATE";
    public static final String ACTION_STOP = "${appId}.DIMMER_STOP";
    public static final String EXTRA_DIM_LEVEL = "dimLevel";
    public static final String EXTRA_TINT = "tint";
    public static final String EXTRA_WARMTH = "warmth";
    public static final String EXTRA_STEALTH = "stealthActive";

    private static final String CHANNEL_ID = "vanguard_dimmer_channel";
    private static final int NOTIFICATION_ID = 7041;

    private static volatile boolean running = false;

    private WindowManager windowManager;
    private View overlayView;
    private TextView stealthClockView;
    private boolean viewAttached = false;

    public static boolean isRunning() {
        return running;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            removeOverlay();
            running = false;
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            running = false;
            stopSelf();
            return START_NOT_STICKY;
        }

        startDimmerForeground();
        running = true;

        int dimLevel = Math.max(0, Math.min(90, intent.getIntExtra(EXTRA_DIM_LEVEL, 0)));
        String tint = intent.getStringExtra(EXTRA_TINT);
        if (tint == null) tint = "neutral";
        int warmth = Math.max(0, Math.min(100, intent.getIntExtra(EXTRA_WARMTH, 25)));
        boolean stealth = intent.getBooleanExtra(EXTRA_STEALTH, false);

        if (!stealth && dimLevel <= 1 && "neutral".equals(tint)) {
            removeOverlay();
            running = false;
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        applyOverlay(dimLevel, tint, warmth, stealth);
        return START_STICKY;
    }

    private void startDimmerForeground() {
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int piFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, launchIntent, piFlags);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        Notification notification = builder
            .setContentTitle("Vanguard Night Dimmer")
            .setContentText("กำลังหรี่แสงทับทุกแอปเพื่อถนอมสายตา")
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .build();

        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private void applyOverlay(int dimLevel, String tint, int warmth, boolean stealth) {
        int color = computeOverlayColor(dimLevel, tint, warmth, stealth);
        int layoutType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;

        int flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
            | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;

        if (!stealth) {
            flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        }

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            layoutType,
            flags,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.TOP | Gravity.START;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            params.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        if (overlayView == null) {
            FrameLayout container = new FrameLayout(this);
            stealthClockView = new TextView(this);
            stealthClockView.setTextColor(Color.argb(110, 229, 154, 36));
            stealthClockView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 48);
            stealthClockView.setGravity(Gravity.CENTER);
            FrameLayout.LayoutParams clockParams = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            );
            container.addView(stealthClockView, clockParams);
            container.setOnClickListener(v -> {
                // Tap wakes screen out of stealth mode
                removeOverlay();
                running = false;
                stopForeground(true);
                stopSelf();
            });
            overlayView = container;
        }

        overlayView.setBackgroundColor(color);
        if (stealthClockView != null) {
            if (stealth) {
                String timeText = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date());
                stealthClockView.setText(timeText);
                stealthClockView.setVisibility(View.VISIBLE);
                stealthClockView.setTextColor("nvg".equals(tint)
                    ? Color.argb(120, 220, 38, 38)
                    : Color.argb(110, 229, 154, 36));
            } else {
                stealthClockView.setVisibility(View.GONE);
            }
        }

        try {
            if (viewAttached) {
                windowManager.updateViewLayout(overlayView, params);
            } else {
                windowManager.addView(overlayView, params);
                viewAttached = true;
            }
        } catch (Exception ignored) {
            // Avoid crashing if overlay token becomes invalid during app switch
        }
    }

    private int computeOverlayColor(int dimLevel, String tint, int warmth, boolean stealth) {
        if (stealth) {
            return Color.argb(244, 2, 2, 3);
        }
        int alpha = Math.round((Math.max(0, Math.min(88, dimLevel)) / 100f) * 230f);
        if ("nvg".equals(tint)) {
            int nvgAlpha = Math.max(48, Math.round(alpha * 0.92f));
            return Color.argb(nvgAlpha, 120, 8, 8);
        }
        if ("warm".equals(tint)) {
            int red = 50 + Math.round(warmth * 0.7f);
            int green = 22 + Math.round(warmth * 0.25f);
            int warmAlpha = Math.max(28, alpha);
            return Color.argb(warmAlpha, Math.min(180, red), Math.min(90, green), 0);
        }
        return Color.argb(alpha, 0, 0, 0);
    }

    private void removeOverlay() {
        if (windowManager != null && overlayView != null && viewAttached) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {
            }
            viewAttached = false;
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Vanguard Night Dimmer",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Overlay dimmer running above navigation and media apps");
            channel.setShowBadge(false);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    @Override
    public void onDestroy() {
        removeOverlay();
        running = false;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;

fs.writeFileSync(path.join(packageDir, 'DimmerOverlayService.java'), dimmerServiceSource, 'utf8');
console.log('Generated DimmerOverlayService.java.');

// 3. Write VanguardNativePlugin.java (real Android app launcher, overlay dimmer, brightness, system audio/EQ)
const pluginSource = `package ${appId};

import android.Manifest;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.audiofx.AudioEffect;
import android.media.audiofx.BassBoost;
import android.media.audiofx.Equalizer;
import android.media.audiofx.LoudnessEnhancer;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(
    name = "VanguardNative",
    permissions = {
        @Permission(alias = "mediaAudio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "legacyStorage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public class VanguardNativePlugin extends Plugin {
    private Equalizer globalEqualizer;
    private BassBoost globalBassBoost;
    private LoudnessEnhancer globalLoudness;
    private MediaPlayer nativePlayer;
    private boolean playerPrepared = false;
    private boolean playerCompleted = false;
    private String currentTrackPath = "";
    private boolean audioEffectsInitialized = false;
    private boolean globalEqSupported = false;
    private int eqBandsCount = 0;

    private synchronized void ensureAudioEffects() {
        if (audioEffectsInitialized) return;
        audioEffectsInitialized = true;
        try {
            globalEqualizer = new Equalizer(0, 0);
            globalEqualizer.setEnabled(true);
            eqBandsCount = globalEqualizer.getNumberOfBands();
            globalEqSupported = eqBandsCount > 0;
        } catch (Throwable ignored) {
            globalEqualizer = null;
            globalEqSupported = false;
            eqBandsCount = 0;
        }
        try {
            globalBassBoost = new BassBoost(0, 0);
            globalBassBoost.setEnabled(true);
        } catch (Throwable ignored) {
            globalBassBoost = null;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            try {
                globalLoudness = new LoudnessEnhancer(0);
                globalLoudness.setEnabled(false);
            } catch (Throwable ignored) {
                globalLoudness = null;
            }
        }
    }

    private boolean isDefaultHomeLauncher(Context ctx) {
        try {
            Intent intent = new Intent(Intent.ACTION_MAIN);
            intent.addCategory(Intent.CATEGORY_HOME);
            ResolveInfo info = ctx.getPackageManager().resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY);
            return info != null
                && info.activityInfo != null
                && ctx.getPackageName().equals(info.activityInfo.packageName);
        } catch (Throwable ignored) {
            return false;
        }
    }

    private int getSystemVolumePercent(Context ctx) {
        try {
            AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return 65;
            int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int cur = am.getStreamVolume(AudioManager.STREAM_MUSIC);
            if (max <= 0) return 65;
            return Math.round((cur * 100f) / max);
        } catch (Throwable ignored) {
            return 65;
        }
    }

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        Context ctx = getContext();
        ensureAudioEffects();
        boolean overlayGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx);
        boolean writeSettingsGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.System.canWrite(ctx);

        JSObject ret = new JSObject();
        ret.put("isNative", true);
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("overlayGranted", overlayGranted);
        ret.put("writeSettingsGranted", writeSettingsGranted);
        ret.put("overlayActive", DimmerOverlayService.isRunning());
        ret.put("isDefaultLauncher", isDefaultHomeLauncher(ctx));
        ret.put("globalEqSupported", globalEqSupported);
        ret.put("eqBandsCount", eqBandsCount);
        ret.put("systemVolumePercent", getSystemVolumePercent(ctx));
        ret.put("storagePermissionGranted", hasStorageAudioPermission());
        call.resolve(ret);
    }

    @PluginMethod
    public void setSystemDimmer(PluginCall call) {
        Context ctx = getContext();
        int dimLevel = Math.max(0, Math.min(90, call.getInt("dimLevel", 0)));
        String tint = call.getString("tint", "neutral");
        int warmth = Math.max(0, Math.min(100, call.getInt("warmth", 25)));
        boolean stealthActive = Boolean.TRUE.equals(call.getBoolean("stealthActive", false));
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));

        boolean overlayGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx);
        boolean writeSettingsGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.System.canWrite(ctx);
        boolean brightnessUpdated = false;
        boolean overlayStarted = false;

        // 1. Update hardware backlight brightness if WRITE_SETTINGS granted
        if (writeSettingsGranted) {
            try {
                Settings.System.putInt(
                    ctx.getContentResolver(),
                    Settings.System.SCREEN_BRIGHTNESS_MODE,
                    Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL
                );
                int targetBrightness = stealthActive
                    ? 5
                    : Math.max(10, Math.min(255, Math.round(255f * (1f - dimLevel / 100f))));
                Settings.System.putInt(
                    ctx.getContentResolver(),
                    Settings.System.SCREEN_BRIGHTNESS,
                    targetBrightness
                );
                brightnessUpdated = true;
            } catch (Throwable ignored) {
                brightnessUpdated = false;
            }
        }

        // 2. Start/update/stop system-wide overlay service over Maps/YouTube/CarPlay
        if (overlayGranted) {
            try {
                boolean shouldRun = enabled && (stealthActive || dimLevel > 1 || !"neutral".equals(tint));
                Intent svc = new Intent(ctx, DimmerOverlayService.class);
                if (shouldRun) {
                    svc.setAction(DimmerOverlayService.ACTION_UPDATE);
                    svc.putExtra(DimmerOverlayService.EXTRA_DIM_LEVEL, dimLevel);
                    svc.putExtra(DimmerOverlayService.EXTRA_TINT, tint);
                    svc.putExtra(DimmerOverlayService.EXTRA_WARMTH, warmth);
                    svc.putExtra(DimmerOverlayService.EXTRA_STEALTH, stealthActive);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        ctx.startForegroundService(svc);
                    } else {
                        ctx.startService(svc);
                    }
                    overlayStarted = true;
                } else {
                    svc.setAction(DimmerOverlayService.ACTION_STOP);
                    ctx.startService(svc);
                    overlayStarted = false;
                }
            } catch (Throwable ignored) {
                overlayStarted = false;
            }
        }

        JSObject ret = new JSObject();
        ret.put("overlayGranted", overlayGranted);
        ret.put("writeSettingsGranted", writeSettingsGranted);
        ret.put("brightnessUpdated", brightnessUpdated);
        ret.put("overlayActive", overlayStarted);
        call.resolve(ret);
    }

    @PluginMethod
    public void setSystemAudio(PluginCall call) {
        Context ctx = getContext();
        ensureAudioEffects();
        Integer volumeOpt = call.getInt("volume");
        JSArray bands = call.getArray("bands");
        Double subwooferOpt = call.getDouble("subwoofer", 0.0);
        boolean loudness = Boolean.TRUE.equals(call.getBoolean("loudness", false));

        boolean volumeUpdated = false;
        boolean eqUpdated = false;

        if (volumeOpt != null) {
            try {
                AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                    int target = Math.max(0, Math.min(max, Math.round((volumeOpt / 100f) * max)));
                    am.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
                    volumeUpdated = true;
                }
            } catch (Throwable ignored) {
            }
        }

        if (globalEqualizer != null && bands != null && bands.length() > 0) {
            try {
                short numBands = globalEqualizer.getNumberOfBands();
                short[] range = globalEqualizer.getBandLevelRange();
                short minLvl = range[0];
                short maxLvl = range[1];
                int srcLen = bands.length();
                for (short b = 0; b < numBands; b++) {
                    float pos = numBands == 1 ? 0f : (b * (srcLen - 1f)) / (numBands - 1f);
                    int idxLow = (int) Math.floor(pos);
                    int idxHigh = Math.min(srcLen - 1, idxLow + 1);
                    float frac = pos - idxLow;
                    double vLow = bands.getDouble(idxLow);
                    double vHigh = bands.getDouble(idxHigh);
                    double db = vLow + (vHigh - vLow) * frac;
                    // Normalize -12..+12 dB to hardware millibel range
                    double norm = Math.max(0.0, Math.min(1.0, (db + 12.0) / 24.0));
                    short level = (short) Math.round(minLvl + norm * (maxLvl - minLvl));
                    globalEqualizer.setBandLevel(b, level);
                }
                eqUpdated = true;
            } catch (Throwable ignored) {
                eqUpdated = false;
            }
        }

        if (globalBassBoost != null && subwooferOpt != null) {
            try {
                short strength = (short) Math.max(0, Math.min(1000, Math.round((subwooferOpt / 12.0) * 1000.0)));
                globalBassBoost.setStrength(strength);
            } catch (Throwable ignored) {
            }
        }

        if (globalLoudness != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            try {
                globalLoudness.setEnabled(loudness);
                if (loudness) {
                    globalLoudness.setTargetGain(450); // +4.5 dB subtle low-volume boost
                }
            } catch (Throwable ignored) {
            }
        }

        JSObject ret = new JSObject();
        ret.put("volumeUpdated", volumeUpdated);
        ret.put("eqUpdated", eqUpdated);
        ret.put("globalEqSupported", globalEqSupported);
        ret.put("systemVolumePercent", getSystemVolumePercent(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void listLaunchableApps(PluginCall call) {
        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        String selfPkg = ctx.getPackageName();
        List<JSObject> appList = new ArrayList<>();

        try {
            Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
            mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> resolved = pm.queryIntentActivities(mainIntent, 0);
            for (ResolveInfo ri : resolved) {
                if (ri.activityInfo == null) continue;
                String pkg = ri.activityInfo.packageName;
                if (pkg == null || pkg.equals(selfPkg)) continue;
                CharSequence labelCs = ri.loadLabel(pm);
                String label = labelCs != null ? labelCs.toString() : pkg;
                JSObject obj = new JSObject();
                obj.put("packageName", pkg);
                obj.put("label", label);
                appList.add(obj);
            }
            Collections.sort(appList, new Comparator<JSObject>() {
                @Override
                public int compare(JSObject a, JSObject b) {
                    String la = a.getString("label");
                    String lb = b.getString("label");
                    if (la == null) la = "";
                    if (lb == null) lb = "";
                    return la.toLowerCase(Locale.getDefault()).compareTo(lb.toLowerCase(Locale.getDefault()));
                }
            });
        } catch (Throwable ignored) {
        }

        JSArray result = new JSArray();
        for (JSObject item : appList) {
            result.put(item);
        }
        JSObject ret = new JSObject();
        ret.put("apps", result);
        call.resolve(ret);
    }

    @PluginMethod
    public void launchApp(PluginCall call) {
        String packageName = call.getString("packageName");
        if (packageName == null || packageName.trim().isEmpty()) {
            call.resolve(new JSObject().put("launched", false));
            return;
        }
        Context ctx = getContext();
        try {
            Intent intent = ctx.getPackageManager().getLaunchIntentForPackage(packageName.trim());
            if (intent == null) {
                call.resolve(new JSObject().put("launched", false));
                return;
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve(new JSObject().put("launched", true));
        } catch (Throwable ignored) {
            call.resolve(new JSObject().put("launched", false));
        }
    }

    @PluginMethod
    public void requestOverlayPermission(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + ctx.getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve(new JSObject().put("opened", true));
        } catch (Throwable ignored) {
            call.resolve(new JSObject().put("opened", false));
        }
    }

    @PluginMethod
    public void requestWriteSettingsPermission(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_WRITE_SETTINGS,
                Uri.parse("package:" + ctx.getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve(new JSObject().put("opened", true));
        } catch (Throwable ignored) {
            call.resolve(new JSObject().put("opened", false));
        }
    }

    @PluginMethod
    public void openDefaultLauncherSettings(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_HOME_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve(new JSObject().put("opened", true));
        } catch (Throwable ignored) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
                call.resolve(new JSObject().put("opened", true));
            } catch (Throwable ignored2) {
                call.resolve(new JSObject().put("opened", false));
            }
        }
    }

    @PluginMethod
    public void openAudioEffectPanel(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent = new Intent(AudioEffect.ACTION_DISPLAY_AUDIO_EFFECT_CONTROL_PANEL);
            intent.putExtra(AudioEffect.EXTRA_PACKAGE_NAME, ctx.getPackageName());
            intent.putExtra(AudioEffect.EXTRA_CONTENT_TYPE, AudioEffect.CONTENT_TYPE_MUSIC);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve(new JSObject().put("opened", true));
        } catch (Throwable ignored) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SOUND_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
                call.resolve(new JSObject().put("opened", true));
            } catch (Throwable ignored2) {
                call.resolve(new JSObject().put("opened", false));
            }
        }
    }

    @PluginMethod
    public void openSystemSettings(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve(new JSObject().put("opened", true));
        } catch (Throwable ignored) {
            call.resolve(new JSObject().put("opened", false));
        }
    }

    private boolean hasStorageAudioPermission() {
        if (Build.VERSION.SDK_INT >= 33) {
            return getPermissionState("mediaAudio") == PermissionState.GRANTED;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return getPermissionState("legacyStorage") == PermissionState.GRANTED;
        }
        return true;
    }

    @PluginMethod
    public void requestStoragePermission(PluginCall call) {
        if (hasStorageAudioPermission()) {
            call.resolve(new JSObject().put("granted", true));
            return;
        }
        String alias = Build.VERSION.SDK_INT >= 33 ? "mediaAudio" : "legacyStorage";
        requestPermissionForAlias(alias, call, "storagePermissionCallback");
    }

    @PermissionCallback
    private void storagePermissionCallback(PluginCall call) {
        call.resolve(new JSObject().put("granted", hasStorageAudioPermission()));
    }

    private String classifySource(String path) {
        String lower = path == null ? "" : path.toLowerCase(Locale.ROOT);
        if (lower.contains("usb") || lower.contains("udisk") || lower.contains("otg") || lower.contains("/mnt/media_rw/")) {
            return "usb";
        }
        if (lower.contains("external_sd") || lower.contains("sdcard1") || lower.contains("extsd") || lower.contains("sd_card")) {
            return "sd";
        }
        return "internal";
    }

    private boolean isAudioFileName(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase(Locale.ROOT);
        return lower.endsWith(".mp3")
            || lower.endsWith(".flac")
            || lower.endsWith(".wav")
            || lower.endsWith(".m4a")
            || lower.endsWith(".aac")
            || lower.endsWith(".ogg")
            || lower.endsWith(".opus")
            || lower.endsWith(".wma");
    }

    private void scanDirectoryRecursive(
        File dir,
        int depth,
        Set<String> seenPaths,
        List<JSObject> outTracks,
        int maxTracks
    ) {
        if (dir == null || depth > 5 || outTracks.size() >= maxTracks) return;
        if (!dir.exists() || !dir.isDirectory() || !dir.canRead()) return;
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            if (outTracks.size() >= maxTracks) return;
            String name = f.getName();
            if (name == null || name.startsWith(".")) continue;
            if (f.isDirectory()) {
                if ("Android".equalsIgnoreCase(name) || "LOST.DIR".equalsIgnoreCase(name)) continue;
                scanDirectoryRecursive(f, depth + 1, seenPaths, outTracks, maxTracks);
            } else if (f.isFile() && isAudioFileName(name)) {
                String abs = f.getAbsolutePath();
                if (seenPaths.contains(abs)) continue;
                seenPaths.add(abs);
                String folder = f.getParentFile() != null ? f.getParentFile().getName() : "USB";
                int dot = name.lastIndexOf('.');
                String title = dot > 0 ? name.substring(0, dot) : name;
                JSObject obj = new JSObject();
                obj.put("id", "fs-" + Math.abs(abs.hashCode()));
                obj.put("title", title.replace('_', ' '));
                obj.put("artist", "ไฟล์จากแฟลชไดรฟ์");
                obj.put("album", folder);
                obj.put("folder", folder);
                obj.put("path", abs);
                obj.put("uri", Uri.fromFile(f).toString());
                obj.put("durationMs", 0);
                obj.put("sizeBytes", f.length());
                obj.put("source", classifySource(abs));
                outTracks.add(obj);
            }
        }
    }

    @PluginMethod
    public void scanDeviceMusic(PluginCall call) {
        boolean permGranted = hasStorageAudioPermission();
        final Context ctx = getContext();
        List<JSObject> tracks = new ArrayList<>();
        Set<String> seenPaths = new HashSet<>();
        JSArray usbMounts = new JSArray();
        int maxTracks = 500;

        // 1. Query MediaStore (covers indexed USB drives, SD cards, and internal Music/)
        if (permGranted) {
            Cursor cursor = null;
            try {
                ContentResolver resolver = ctx.getContentResolver();
                String[] projection = new String[] {
                    MediaStore.Audio.Media._ID,
                    MediaStore.Audio.Media.TITLE,
                    MediaStore.Audio.Media.ARTIST,
                    MediaStore.Audio.Media.ALBUM,
                    MediaStore.Audio.Media.DATA,
                    MediaStore.Audio.Media.DURATION,
                    MediaStore.Audio.Media.SIZE,
                };
                String selection = MediaStore.Audio.Media.IS_MUSIC + " != 0";
                cursor = resolver.query(
                    MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                    projection,
                    selection,
                    null,
                    MediaStore.Audio.Media.TITLE + " ASC"
                );
                if (cursor != null) {
                    int idCol = cursor.getColumnIndex(MediaStore.Audio.Media._ID);
                    int titleCol = cursor.getColumnIndex(MediaStore.Audio.Media.TITLE);
                    int artistCol = cursor.getColumnIndex(MediaStore.Audio.Media.ARTIST);
                    int albumCol = cursor.getColumnIndex(MediaStore.Audio.Media.ALBUM);
                    int dataCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATA);
                    int durCol = cursor.getColumnIndex(MediaStore.Audio.Media.DURATION);
                    int sizeCol = cursor.getColumnIndex(MediaStore.Audio.Media.SIZE);
                    while (cursor.moveToNext() && tracks.size() < maxTracks) {
                        String path = dataCol >= 0 ? cursor.getString(dataCol) : null;
                        if (path == null || seenPaths.contains(path)) continue;
                        seenPaths.add(path);
                        long mediaId = idCol >= 0 ? cursor.getLong(idCol) : 0L;
                        String title = titleCol >= 0 ? cursor.getString(titleCol) : "";
                        String artist = artistCol >= 0 ? cursor.getString(artistCol) : "";
                        String album = albumCol >= 0 ? cursor.getString(albumCol) : "";
                        long durMs = durCol >= 0 ? cursor.getLong(durCol) : 0L;
                        long sizeBytes = sizeCol >= 0 ? cursor.getLong(sizeCol) : 0L;
                        File file = new File(path);
                        String folder = file.getParentFile() != null ? file.getParentFile().getName() : "Music";
                        if (title == null || title.trim().isEmpty()) {
                            String fname = file.getName();
                            int dot = fname.lastIndexOf('.');
                            title = dot > 0 ? fname.substring(0, dot) : fname;
                        }
                        if (artist == null || "<unknown>".equalsIgnoreCase(artist.trim())) {
                            artist = "ไม่ระบุศิลปิน";
                        }
                        Uri contentUri = Uri.withAppendedPath(
                            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                            String.valueOf(mediaId)
                        );
                        JSObject obj = new JSObject();
                        obj.put("id", "ms-" + mediaId);
                        obj.put("title", title);
                        obj.put("artist", artist);
                        obj.put("album", album == null ? "" : album);
                        obj.put("folder", folder);
                        obj.put("path", path);
                        obj.put("uri", contentUri.toString());
                        obj.put("durationMs", durMs);
                        obj.put("sizeBytes", sizeBytes);
                        obj.put("source", classifySource(path));
                        tracks.add(obj);
                    }
                }
            } catch (Throwable ignored) {
            } finally {
                if (cursor != null) {
                    try {
                        cursor.close();
                    } catch (Throwable ignored) {
                    }
                }
            }
        }

        // 2. Direct USB / SD mount scan for Chinese head units (FYT/MTK/TS10/TS18) that bypass MediaStore
        String[] candidateRoots = new String[] {
            "/mnt/usb_storage",
            "/mnt/usb_storage1",
            "/mnt/usb_storage2",
            "/mnt/udisk",
            "/mnt/udisk1",
            "/mnt/media_rw",
            "/mnt/external_sd",
            "/storage"
        };
        for (String rootPath : candidateRoots) {
            try {
                File root = new File(rootPath);
                if (!root.exists() || !root.isDirectory()) continue;
                if ("/storage".equals(rootPath) || "/mnt/media_rw".equals(rootPath)) {
                    File[] children = root.listFiles();
                    if (children != null) {
                        for (File child : children) {
                            String cname = child.getName();
                            if (cname == null || "self".equals(cname) || "emulated".equals(cname) || "knox-emulated".equals(cname)) {
                                continue;
                            }
                            if (child.isDirectory() && child.canRead()) {
                                usbMounts.put(child.getAbsolutePath());
                                scanDirectoryRecursive(child, 0, seenPaths, tracks, maxTracks);
                            }
                        }
                    }
                } else if (root.canRead()) {
                    usbMounts.put(root.getAbsolutePath());
                    scanDirectoryRecursive(root, 0, seenPaths, tracks, maxTracks);
                }
            } catch (Throwable ignored) {
            }
        }

        JSArray trackArr = new JSArray();
        for (JSObject t : tracks) {
            trackArr.put(t);
        }
        JSObject ret = new JSObject();
        ret.put("permissionGranted", permGranted);
        ret.put("usbMounts", usbMounts);
        ret.put("tracks", trackArr);
        call.resolve(ret);
    }

    private void releaseNativePlayer() {
        playerPrepared = false;
        playerCompleted = false;
        if (nativePlayer != null) {
            try {
                nativePlayer.reset();
                nativePlayer.release();
            } catch (Throwable ignored) {
            }
            nativePlayer = null;
        }
    }

    @PluginMethod
    public void playNativeAudio(PluginCall call) {
        String uriStr = call.getString("uri");
        Double volumeOpt = call.getDouble("volume");
        if (uriStr == null || uriStr.trim().isEmpty()) {
            call.resolve(new JSObject().put("started", false).put("durationSec", 0));
            return;
        }
        try {
            releaseNativePlayer();
            ensureAudioEffects();
            nativePlayer = new MediaPlayer();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                nativePlayer.setAudioAttributes(
                    new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                );
            } else {
                nativePlayer.setAudioStreamType(AudioManager.STREAM_MUSIC);
            }
            Uri parsed = Uri.parse(uriStr.trim());
            if ("content".equalsIgnoreCase(parsed.getScheme()) || "file".equalsIgnoreCase(parsed.getScheme())) {
                nativePlayer.setDataSource(getContext(), parsed);
            } else {
                nativePlayer.setDataSource(uriStr.trim());
            }
            if (volumeOpt != null) {
                float vol = (float) Math.max(0.0, Math.min(1.0, volumeOpt / 100.0));
                nativePlayer.setVolume(vol, vol);
            }
            nativePlayer.setOnCompletionListener(mp -> {
                playerCompleted = true;
            });
            nativePlayer.prepare();
            nativePlayer.start();
            playerPrepared = true;
            playerCompleted = false;
            currentTrackPath = uriStr.trim();
            int durSec = Math.max(0, nativePlayer.getDuration() / 1000);
            call.resolve(new JSObject().put("started", true).put("durationSec", durSec));
        } catch (Throwable ignored) {
            releaseNativePlayer();
            call.resolve(new JSObject().put("started", false).put("durationSec", 0));
        }
    }

    @PluginMethod
    public void pauseNativeAudio(PluginCall call) {
        try {
            if (nativePlayer != null && playerPrepared && nativePlayer.isPlaying()) {
                nativePlayer.pause();
                call.resolve(new JSObject().put("paused", true));
                return;
            }
        } catch (Throwable ignored) {
        }
        call.resolve(new JSObject().put("paused", false));
    }

    @PluginMethod
    public void resumeNativeAudio(PluginCall call) {
        try {
            if (nativePlayer != null && playerPrepared) {
                playerCompleted = false;
                nativePlayer.start();
                call.resolve(new JSObject().put("resumed", true));
                return;
            }
        } catch (Throwable ignored) {
        }
        call.resolve(new JSObject().put("resumed", false));
    }

    @PluginMethod
    public void seekNativeAudio(PluginCall call) {
        Double posSec = call.getDouble("positionSec", 0.0);
        try {
            if (nativePlayer != null && playerPrepared && posSec != null) {
                int targetMs = Math.max(0, (int) Math.round(posSec * 1000.0));
                nativePlayer.seekTo(targetMs);
                call.resolve(new JSObject().put("seeked", true));
                return;
            }
        } catch (Throwable ignored) {
        }
        call.resolve(new JSObject().put("seeked", false));
    }

    @PluginMethod
    public void stopNativeAudio(PluginCall call) {
        releaseNativePlayer();
        currentTrackPath = "";
        call.resolve(new JSObject().put("stopped", true));
    }

    @PluginMethod
    public void setNativeAudioVolume(PluginCall call) {
        Double volOpt = call.getDouble("volume", 100.0);
        try {
            if (nativePlayer != null && volOpt != null) {
                float vol = (float) Math.max(0.0, Math.min(1.0, volOpt / 100.0));
                nativePlayer.setVolume(vol, vol);
                call.resolve(new JSObject().put("updated", true));
                return;
            }
        } catch (Throwable ignored) {
        }
        call.resolve(new JSObject().put("updated", false));
    }

    @PluginMethod
    public void getNativePlaybackState(PluginCall call) {
        JSObject ret = new JSObject();
        boolean isPlaying = false;
        double posSec = 0.0;
        double durSec = 0.0;
        try {
            if (nativePlayer != null && playerPrepared) {
                isPlaying = nativePlayer.isPlaying();
                posSec = Math.max(0, nativePlayer.getCurrentPosition()) / 1000.0;
                durSec = Math.max(0, nativePlayer.getDuration()) / 1000.0;
            }
        } catch (Throwable ignored) {
        }
        ret.put("isPlaying", isPlaying);
        ret.put("isCompleted", playerCompleted);
        ret.put("positionSec", posSec);
        ret.put("durationSec", durSec);
        ret.put("currentPath", currentTrackPath);
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        releaseNativePlayer();
        try {
            if (globalEqualizer != null) globalEqualizer.release();
            if (globalBassBoost != null) globalBassBoost.release();
            if (globalLoudness != null) globalLoudness.release();
        } catch (Throwable ignored) {
        }
        super.handleOnDestroy();
    }
}
`;

fs.writeFileSync(path.join(packageDir, 'VanguardNativePlugin.java'), pluginSource, 'utf8');
console.log('Generated VanguardNativePlugin.java.');

// 4. Write MainActivity.java registering VanguardNativePlugin + WebView safety + keep-screen-on + sticky immersive fullscreen
const mainActivitySource = `package ${appId};

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(VanguardNativePlugin.class);
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        configureWebViewSafely();
        hideSystemUI();
    }

    private void configureWebViewSafely() {
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView webView = getBridge().getWebView();
                webView.setBackgroundColor(Color.parseColor("#0B0D0F"));
                WebSettings settings = webView.getSettings();
                settings.setJavaScriptEnabled(true);
                settings.setDomStorageEnabled(true);
                settings.setDatabaseEnabled(true);
                settings.setMediaPlaybackRequiresUserGesture(false);
            }
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUI();
        }
    }

    private void hideSystemUI() {
        try {
            View decorView = getWindow().getDecorView();
            decorView.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
            );
        } catch (Throwable ignored) {
        }
    }
}
`;

fs.writeFileSync(path.join(packageDir, 'MainActivity.java'), mainActivitySource, 'utf8');
console.log(`Updated MainActivity.java in ${packageDir}.`);

// 5. Strip PWA Service Worker registration & crossorigin attributes inside Android APK assets
// so older WebViews / Capacitor's local asset server never hang or block script execution.
const androidAssetsPublic = path.join(androidMainDir, 'assets', 'public');
const androidIndexPath = path.join(androidAssetsPublic, 'index.html');
if (fs.existsSync(androidIndexPath)) {
  let html = fs.readFileSync(androidIndexPath, 'utf8');
  html = html.replace(/<script[^>]*id="vite-plugin-pwa:register-sw"[^>]*><\/script>/gi, '');
  html = html.replace(/\s+crossorigin(?:="[^"]*")?/gi, '');
  html = html.replace(/<link[^>]*rel="manifest"[^>]*>/gi, '');
  html = html.replace(/<script\s+type="module"\s+src="(\/assets\/[^"]+\.js)"/gi, '<script defer src="$1"');
  fs.writeFileSync(androidIndexPath, html, 'utf8');
  console.log('Cleaned Android assets/public/index.html (defer script, removed registerSW.js/manifest/crossorigin).');
}
for (const swFile of ['registerSW.js', 'sw.js', 'manifest.webmanifest']) {
  const full = path.join(androidAssetsPublic, swFile);
  if (fs.existsSync(full)) {
    fs.unlinkSync(full);
    console.log(`Removed ${swFile} from Android assets/public.`);
  }
}

// 5b. Unlayer Tailwind v4 CSS & convert modern color/selector syntax so legacy Android WebViews (Chrome 58–98)
// render the full dark matte tactical theme instead of dropping @layer blocks.
const androidAssetsDir = path.join(androidAssetsPublic, 'assets');
if (fs.existsSync(androidAssetsDir)) {
  for (const file of fs.readdirSync(androidAssetsDir)) {
    if (!file.endsWith('.css')) continue;
    const cssPath = path.join(androidAssetsDir, file);
    const originalCss = fs.readFileSync(cssPath, 'utf8');
    const compatCss = transformCssForLegacyWebView(originalCss);
    fs.writeFileSync(cssPath, compatCss, 'utf8');
    console.log(`Transformed ${file} for legacy WebView (${originalCss.length} -> ${compatCss.length} bytes).`);
  }
}

// 6. Copy Vanguard icon into res/drawable as optional reference
const iconSrc = path.join(rootDir, 'public', 'pwa-512x512.png');
const drawableDir = path.join(androidMainDir, 'res', 'drawable');
if (fs.existsSync(iconSrc) && fs.existsSync(drawableDir)) {
  fs.copyFileSync(iconSrc, path.join(drawableDir, 'vanguard_icon.png'));
  console.log('Copied Vanguard icon to res/drawable/vanguard_icon.png.');
}
