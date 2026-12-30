import type {AudioSettings, DimmerSettings, DimmerTint} from '../types/launcher';

export interface NativeCapabilities {
  isNative: boolean;
  sdkInt: number;
  overlayGranted: boolean;
  writeSettingsGranted: boolean;
  overlayActive: boolean;
  isDefaultLauncher: boolean;
  globalEqSupported: boolean;
  eqBandsCount: number;
  systemVolumePercent: number;
  storagePermissionGranted?: boolean;
}

export interface NativeScannedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  folder: string;
  path: string;
  uri: string;
  durationMs: number;
  sizeBytes: number;
  source: 'usb' | 'sd' | 'internal';
}

export interface NativeMusicScanResult {
  permissionGranted: boolean;
  usbMounts: string[];
  tracks: NativeScannedTrack[];
}

export interface NativePlaybackState {
  isPlaying: boolean;
  isCompleted: boolean;
  positionSec: number;
  durationSec: number;
  currentPath: string;
}

export interface InstalledAndroidApp {
  packageName: string;
  label: string;
}

export interface DimmerSyncResult {
  overlayGranted: boolean;
  writeSettingsGranted: boolean;
  brightnessUpdated: boolean;
  overlayActive: boolean;
}

export interface AudioSyncResult {
  volumeUpdated: boolean;
  eqUpdated: boolean;
  globalEqSupported: boolean;
  systemVolumePercent: number;
}

interface VanguardNativePluginApi {
  getCapabilities(): Promise<NativeCapabilities>;
  setSystemDimmer(opts: {
    dimLevel: number;
    tint: DimmerTint;
    warmth: number;
    stealthActive: boolean;
    enabled: boolean;
  }): Promise<DimmerSyncResult>;
  setSystemAudio(opts: {
    volume: number;
    bands: number[];
    subwoofer: number;
    loudness: boolean;
  }): Promise<AudioSyncResult>;
  listLaunchableApps(): Promise<{apps: InstalledAndroidApp[]}>;
  launchApp(opts: {packageName: string}): Promise<{launched: boolean}>;
  requestOverlayPermission(): Promise<{opened: boolean}>;
  requestWriteSettingsPermission(): Promise<{opened: boolean}>;
  openDefaultLauncherSettings(): Promise<{opened: boolean}>;
  openAudioEffectPanel(): Promise<{opened: boolean}>;
  openSystemSettings(): Promise<{opened: boolean}>;
  requestStoragePermission(): Promise<{granted: boolean}>;
  scanDeviceMusic(): Promise<NativeMusicScanResult>;
  playNativeAudio(opts: {uri: string; volume?: number}): Promise<{started: boolean; durationSec: number}>;
  pauseNativeAudio(): Promise<{paused: boolean}>;
  resumeNativeAudio(): Promise<{resumed: boolean}>;
  seekNativeAudio(opts: {positionSec: number}): Promise<{seeked: boolean}>;
  stopNativeAudio(): Promise<{stopped: boolean}>;
  setNativeAudioVolume(opts: {volume: number}): Promise<{updated: boolean}>;
  getNativePlaybackState(): Promise<NativePlaybackState>;
}

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: {
        VanguardNative?: VanguardNativePluginApi;
      };
    };
  }
}

export const WEB_FALLBACK_CAPABILITIES: NativeCapabilities = {
  isNative: false,
  sdkInt: 0,
  overlayGranted: false,
  writeSettingsGranted: false,
  overlayActive: false,
  isDefaultLauncher: false,
  globalEqSupported: false,
  eqBandsCount: 0,
  systemVolumePercent: 65,
  storagePermissionGranted: false,
};

function getPlugin(): VanguardNativePluginApi | null {
  if (typeof window === 'undefined') return null;
  const plugin = window.Capacitor?.Plugins?.VanguardNative;
  return plugin ?? null;
}

export function isNativeAndroid(): boolean {
  return getPlugin() !== null;
}

export function resampleEqBands(sourceBands: number[], targetCount: number): number[] {
  if (sourceBands.length === 0 || targetCount <= 0) return [];
  if (targetCount === 1) return [Number(sourceBands[0].toFixed(2))];
  if (sourceBands.length === targetCount) {
    return sourceBands.map((v) => Number(Math.max(-12, Math.min(12, v)).toFixed(2)));
  }

  const out: number[] = [];
  for (let i = 0; i < targetCount; i++) {
    const pos = (i * (sourceBands.length - 1)) / (targetCount - 1);
    const low = Math.floor(pos);
    const high = Math.min(sourceBands.length - 1, low + 1);
    const frac = pos - low;
    const interpolated = sourceBands[low] + (sourceBands[high] - sourceBands[low]) * frac;
    out.push(Number(Math.max(-12, Math.min(12, interpolated)).toFixed(2)));
  }
  return out;
}

export function computeOverlayRgba(
  dimLevel: number,
  tint: DimmerTint,
  warmth: number,
  stealthActive: boolean,
): {a: number; r: number; g: number; b: number} {
  if (stealthActive) {
    return {a: 244, r: 2, g: 2, b: 3};
  }
  const alpha = Math.round((Math.max(0, Math.min(88, dimLevel)) / 100) * 230);
  if (tint === 'nvg') {
    return {a: Math.max(48, Math.round(alpha * 0.92)), r: 120, g: 8, b: 8};
  }
  if (tint === 'warm') {
    const r = Math.min(180, 50 + Math.round(warmth * 0.7));
    const g = Math.min(90, 22 + Math.round(warmth * 0.25));
    return {a: Math.max(28, alpha), r, g, b: 0};
  }
  return {a: alpha, r: 0, g: 0, b: 0};
}

export async function getNativeCapabilities(): Promise<NativeCapabilities> {
  const plugin = getPlugin();
  if (!plugin) return {...WEB_FALLBACK_CAPABILITIES};
  try {
    return await plugin.getCapabilities();
  } catch {
    return {...WEB_FALLBACK_CAPABILITIES};
  }
}

export async function syncSystemDimmer(
  dimmer: DimmerSettings,
  enabled = true,
): Promise<DimmerSyncResult | null> {
  const plugin = getPlugin();
  if (!plugin) return null;
  try {
    return await plugin.setSystemDimmer({
      dimLevel: dimmer.dimLevel,
      tint: dimmer.tint,
      warmth: dimmer.warmth,
      stealthActive: dimmer.stealthActive,
      enabled,
    });
  } catch {
    return null;
  }
}

export async function syncSystemAudio(audio: AudioSettings): Promise<AudioSyncResult | null> {
  const plugin = getPlugin();
  if (!plugin) return null;
  try {
    return await plugin.setSystemAudio({
      volume: audio.volume,
      bands: audio.bands,
      subwoofer: audio.subwoofer,
      loudness: audio.loudness,
    });
  } catch {
    return null;
  }
}

export async function listInstalledApps(): Promise<InstalledAndroidApp[]> {
  const plugin = getPlugin();
  if (!plugin) return [];
  try {
    const res = await plugin.listLaunchableApps();
    return Array.isArray(res?.apps) ? res.apps : [];
  } catch {
    return [];
  }
}

export async function launchInstalledApp(packageName: string): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin || !packageName.trim()) return false;
  try {
    const res = await plugin.launchApp({packageName: packageName.trim()});
    return Boolean(res?.launched);
  } catch {
    return false;
  }
}

export async function requestOverlayPermission(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.requestOverlayPermission();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function requestWriteSettingsPermission(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.requestWriteSettingsPermission();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function openDefaultLauncherSettings(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.openDefaultLauncherSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function openAudioEffectPanel(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.openAudioEffectPanel();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function openSystemSettings(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.openSystemSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function requestStoragePermission(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.requestStoragePermission();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function scanNativeDeviceMusic(): Promise<NativeMusicScanResult> {
  const plugin = getPlugin();
  if (!plugin) {
    return {permissionGranted: false, usbMounts: [], tracks: []};
  }
  try {
    const res = await plugin.scanDeviceMusic();
    return {
      permissionGranted: Boolean(res?.permissionGranted),
      usbMounts: Array.isArray(res?.usbMounts) ? res.usbMounts : [],
      tracks: Array.isArray(res?.tracks) ? res.tracks : [],
    };
  } catch {
    return {permissionGranted: false, usbMounts: [], tracks: []};
  }
}

export async function playNativeAudio(
  uri: string,
  volume?: number,
): Promise<{started: boolean; durationSec: number}> {
  const plugin = getPlugin();
  if (!plugin) return {started: false, durationSec: 0};
  try {
    const res = await plugin.playNativeAudio({uri, volume});
    return {started: Boolean(res?.started), durationSec: Number(res?.durationSec) || 0};
  } catch {
    return {started: false, durationSec: 0};
  }
}

export async function pauseNativeAudio(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.pauseNativeAudio();
    return Boolean(res?.paused);
  } catch {
    return false;
  }
}

export async function resumeNativeAudio(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.resumeNativeAudio();
    return Boolean(res?.resumed);
  } catch {
    return false;
  }
}

export async function seekNativeAudio(positionSec: number): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.seekNativeAudio({positionSec});
    return Boolean(res?.seeked);
  } catch {
    return false;
  }
}

export async function stopNativeAudio(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.stopNativeAudio();
    return Boolean(res?.stopped);
  } catch {
    return false;
  }
}

export async function setNativeAudioVolume(volume: number): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.setNativeAudioVolume({volume});
    return Boolean(res?.updated);
  } catch {
    return false;
  }
}

export async function getNativePlaybackState(): Promise<NativePlaybackState | null> {
  const plugin = getPlugin();
  if (!plugin) return null;
  try {
    return await plugin.getNativePlaybackState();
  } catch {
    return null;
  }
}
