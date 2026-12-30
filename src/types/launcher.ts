export type ViewId = 'home' | 'music' | 'map' | 'audio' | 'dimmer' | 'apps' | 'youtube' | 'browser';

export type DimmerTint = 'neutral' | 'warm' | 'nvg';

export interface DimmerSettings {
  dimLevel: number; // 0 (bright) to 88 (ultra-dark attenuation %)
  tint: DimmerTint;
  warmth: number; // 0 - 100
  autoSchedule: boolean;
  nightStart: string; // HH:MM
  nightEnd: string; // HH:MM
  nightPresetLevel: number;
  nightPresetTint: DimmerTint;
  stealthActive: boolean;
}

export type AppIconKey =
  | 'usb'
  | 'carplay'
  | 'maps'
  | 'youtube'
  | 'ytmusic'
  | 'audio'
  | 'dimmer'
  | 'radio'
  | 'phone'
  | 'settings'
  | 'compass'
  | 'globe';

export interface LauncherApp {
  id: string;
  name: string;
  subtitle: string;
  icon: AppIconKey;
  actionType: 'internal' | 'external' | 'intent';
  target: string; // internal ViewId, https URL, or Android intent/package URI
  packageName?: string;
  enabled: boolean;
  isCore?: boolean;
}

export interface EqBand {
  freq: number;
  label: string;
  gain: number; // -12 to +12 dB
}

export interface AudioSettings {
  presetName: string;
  bands: number[]; // 10 gain values in dB (-12..+12)
  volume: number; // 0..100
  fader: number; // -1 (rear) to +1 (front)
  balance: number; // -1 (left) to +1 (right)
  subwoofer: number; // 0..12 dB
  loudness: boolean;
  delayFrontLeft: number; // ms
  delayFrontRight: number; // ms
  delayRearLeft: number; // ms
  delayRearRight: number; // ms
}

export interface OfflineWaypoint {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  category: 'home' | 'fuel' | 'city' | 'saved';
  note?: string;
}

export interface DebloatEntry {
  id: string;
  packageName: string;
  label: string;
  impact: string;
  command: string;
  category: 'ads' | 'bloat' | 'performance';
}

export interface BootSettings {
  enabled: boolean;
  title: string;
  subtitle: string;
  durationMs: number; // 1200..3500
  customLogoDataUrl: string | null;
}

export interface SavedVideo {
  id: string;
  videoId: string;
  title: string;
  category: string;
}

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
  canEmbed?: boolean;
}

export interface GpsSnapshot {
  status: 'idle' | 'active' | 'denied' | 'unavailable';
  lat: number | null;
  lng: number | null;
  speedKmh: number | null;
  heading: number | null;
  accuracy: number | null;
  updatedAt: number | null;
}
