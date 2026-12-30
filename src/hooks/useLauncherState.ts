import {useCallback, useEffect, useState} from 'react';
import {
  DEFAULT_APPS,
  DEFAULT_AUDIO,
  DEFAULT_BOOKMARKS,
  DEFAULT_BOOT,
  DEFAULT_DIMMER,
  DEFAULT_VIDEOS,
  DEFAULT_WAYPOINTS,
} from '../data/defaults';
import type {
  AudioSettings,
  BootSettings,
  BrowserBookmark,
  DimmerSettings,
  GpsSnapshot,
  LauncherApp,
  OfflineWaypoint,
  SavedVideo,
} from '../types/launcher';

const STORAGE_KEYS = {
  apps: 'vanguard_apps_v1',
  audio: 'vanguard_audio_v1',
  boot: 'vanguard_boot_v1',
  dimmer: 'vanguard_dimmer_v1',
  waypoints: 'vanguard_waypoints_v1',
  videos: 'vanguard_videos_v1',
  bookmarks: 'vanguard_bookmarks_v1',
} as const;

function loadAndUpgradeApps(): LauncherApp[] {
  const stored = readStorage<LauncherApp[] | null>(STORAGE_KEYS.apps, null);
  if (!stored || !Array.isArray(stored)) return DEFAULT_APPS;
  const upgraded = stored.map((app) =>
    app.id === 'youtube' && app.actionType === 'external'
      ? {
          ...app,
          subtitle: 'ดูขณะขับ · โหมดจอเล็ก',
          actionType: 'internal' as const,
          target: 'youtube',
        }
      : app,
  );
  for (const defApp of DEFAULT_APPS) {
    if (!upgraded.some((a) => a.id === defApp.id)) {
      if (defApp.id === 'usb-music') {
        upgraded.unshift(defApp);
      } else {
        upgraded.push(defApp);
      }
    }
  }
  return upgraded;
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or restricted
  }
}

export function isTimeInRange(nowMinutes: number, startHHMM: string, endHHMM: string): boolean {
  const [sh, sm] = startHHMM.split(':').map(Number);
  const [eh, em] = endHHMM.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return false;
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start === end) return false;
  if (start < end) {
    return nowMinutes >= start && nowMinutes < end;
  }
  return nowMinutes >= start || nowMinutes < end;
}

export function useLauncherState() {
  const [apps, setApps] = useState<LauncherApp[]>(() => loadAndUpgradeApps());
  const [audio, setAudio] = useState<AudioSettings>(() => readStorage(STORAGE_KEYS.audio, DEFAULT_AUDIO));
  const [boot, setBoot] = useState<BootSettings>(() => ({
    ...DEFAULT_BOOT,
    ...readStorage<Partial<BootSettings>>(STORAGE_KEYS.boot, {}),
  }));
  const [dimmer, setDimmer] = useState<DimmerSettings>(() => ({
    ...DEFAULT_DIMMER,
    ...readStorage<Partial<DimmerSettings>>(STORAGE_KEYS.dimmer, {}),
    stealthActive: false, // always wake cleanly on boot
  }));
  const [waypoints, setWaypoints] = useState<OfflineWaypoint[]>(() =>
    readStorage(STORAGE_KEYS.waypoints, DEFAULT_WAYPOINTS),
  );
  const [videos, setVideos] = useState<SavedVideo[]>(() =>
    readStorage(STORAGE_KEYS.videos, DEFAULT_VIDEOS),
  );
  const [bookmarks, setBookmarks] = useState<BrowserBookmark[]>(() =>
    readStorage(STORAGE_KEYS.bookmarks, DEFAULT_BOOKMARKS),
  );
  const [scheduleAppliedKey, setScheduleAppliedKey] = useState<string>('');
  const [gps, setGps] = useState<GpsSnapshot>({
    status: 'idle',
    lat: null,
    lng: null,
    speedKmh: null,
    heading: null,
    accuracy: null,
    updatedAt: null,
  });

  useEffect(() => {
    writeStorage(STORAGE_KEYS.apps, apps);
  }, [apps]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.audio, audio);
  }, [audio]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.boot, boot);
  }, [boot]);

  useEffect(() => {
    const {stealthActive: _ignore, ...persistable} = dimmer;
    writeStorage(STORAGE_KEYS.dimmer, persistable);
  }, [dimmer]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.waypoints, waypoints);
  }, [waypoints]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.videos, videos);
  }, [videos]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.bookmarks, bookmarks);
  }, [bookmarks]);

  // Reflect NVG mode class on <html> so CSS accent variables switch cleanly to tactical red
  useEffect(() => {
    const root = document.documentElement;
    if (dimmer.tint === 'nvg') {
      root.classList.add('nvg-mode');
    } else {
      root.classList.remove('nvg-mode');
    }
  }, [dimmer.tint]);

  // Auto Night Schedule check every 30s
  useEffect(() => {
    if (!dimmer.autoSchedule) return;
    const evaluate = () => {
      const now = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      const inNight = isTimeInRange(mins, dimmer.nightStart, dimmer.nightEnd);
      const phaseKey = `${inNight ? 'night' : 'day'}-${dimmer.nightStart}-${dimmer.nightEnd}`;
      if (phaseKey !== scheduleAppliedKey) {
        setScheduleAppliedKey(phaseKey);
        if (inNight) {
          setDimmer((prev) => ({
            ...prev,
            dimLevel: Math.max(prev.dimLevel, prev.nightPresetLevel),
            tint: prev.tint === 'nvg' ? 'nvg' : prev.nightPresetTint,
          }));
        }
      }
    };
    evaluate();
    const id = window.setInterval(evaluate, 30000);
    return () => window.clearInterval(id);
  }, [dimmer.autoSchedule, dimmer.nightStart, dimmer.nightEnd, scheduleAppliedKey]);

  const requestGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGps((prev) => ({...prev, status: 'unavailable'}));
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setGps({
          status: 'active',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          speedKmh:
            typeof pos.coords.speed === 'number' && !Number.isNaN(pos.coords.speed)
              ? Math.max(0, Math.round(pos.coords.speed * 3.6))
              : 0,
          heading:
            typeof pos.coords.heading === 'number' && !Number.isNaN(pos.coords.heading)
              ? Math.round(pos.coords.heading)
              : null,
          accuracy: Math.round(pos.coords.accuracy),
          updatedAt: pos.timestamp,
        });
      },
      (err) => {
        setGps((prev) => ({
          ...prev,
          status: err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable',
        }));
      },
      {enableHighAccuracy: true, maximumAge: 2000, timeout: 10000},
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const getStorageUsageBytes = useCallback(() => {
    let total = 0;
    try {
      for (const key of Object.values(STORAGE_KEYS)) {
        const val = localStorage.getItem(key);
        if (val) total += val.length * 2;
      }
    } catch {
      return 0;
    }
    return total;
  }, []);

  const clearCaches = useCallback(async () => {
    let removedCaches = 0;
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n)));
      removedCaches = names.length;
    }
    return removedCaches;
  }, []);

  const resetAllDefaults = useCallback(() => {
    setApps(DEFAULT_APPS);
    setAudio(DEFAULT_AUDIO);
    setBoot(DEFAULT_BOOT);
    setDimmer(DEFAULT_DIMMER);
    setWaypoints(DEFAULT_WAYPOINTS);
    setVideos(DEFAULT_VIDEOS);
    setBookmarks(DEFAULT_BOOKMARKS);
  }, []);

  const exportBackup = useCallback(() => {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        apps,
        audio,
        boot,
        dimmer,
        waypoints,
        videos,
        bookmarks,
      },
      null,
      2,
    );
  }, [apps, audio, boot, dimmer, waypoints, videos, bookmarks]);

  const importBackup = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<{
        apps: LauncherApp[];
        audio: AudioSettings;
        boot: BootSettings;
        dimmer: DimmerSettings;
        waypoints: OfflineWaypoint[];
        videos: SavedVideo[];
        bookmarks: BrowserBookmark[];
      }>;
      if (Array.isArray(parsed.apps)) setApps(parsed.apps);
      if (parsed.audio && Array.isArray(parsed.audio.bands)) setAudio(parsed.audio);
      if (parsed.boot && typeof parsed.boot.enabled === 'boolean') {
        setBoot({...DEFAULT_BOOT, ...parsed.boot});
      }
      if (parsed.dimmer && typeof parsed.dimmer.dimLevel === 'number') {
        setDimmer({...DEFAULT_DIMMER, ...parsed.dimmer, stealthActive: false});
      }
      if (Array.isArray(parsed.waypoints)) setWaypoints(parsed.waypoints);
      if (Array.isArray(parsed.videos)) setVideos(parsed.videos);
      if (Array.isArray(parsed.bookmarks)) setBookmarks(parsed.bookmarks);
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    apps,
    setApps,
    audio,
    setAudio,
    boot,
    setBoot,
    dimmer,
    setDimmer,
    waypoints,
    setWaypoints,
    videos,
    setVideos,
    bookmarks,
    setBookmarks,
    gps,
    requestGps,
    getStorageUsageBytes,
    clearCaches,
    resetAllDefaults,
    exportBackup,
    importBackup,
  };
}
