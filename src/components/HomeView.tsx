import {
  ChevronRight,
  Compass,
  ExternalLink,
  Moon,
  Navigation,
  Play,
  SlidersHorizontal,
  Square,
  Sun,
  Volume2,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {DIMMER_PRESETS} from '../data/defaults';
import type {
  AudioSettings,
  DimmerSettings,
  GpsSnapshot,
  LauncherApp,
  ViewId,
} from '../types/launcher';
import {AppIcon} from './AppIcon';
import {PWAInstallButton} from './PWAControls';

const TOPO_BG = '/src/assets/images/tactical_topo_bg_1798624723734.jpg';

const THAI_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

function headingToCompass(deg: number | null): string {
  if (deg === null) return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

interface HomeViewProps {
  apps: LauncherApp[];
  dimmer: DimmerSettings;
  audio: AudioSettings;
  gps: GpsSnapshot;
  isTestTonePlaying: boolean;
  onNavigate: (view: ViewId) => void;
  onLaunchApp: (app: LauncherApp) => void;
  onUpdateDimmer: (patch: Partial<DimmerSettings>) => void;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onToggleTestTone: () => void;
  onRequestGps: () => void;
}

export function HomeView({
  apps,
  dimmer,
  audio,
  gps,
  isTestTonePlaying,
  onNavigate,
  onLaunchApp,
  onUpdateDimmer,
  onUpdateAudio,
  onToggleTestTone,
  onRequestGps,
}: HomeViewProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const visibleApps = apps.filter((a) => a.enabled);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const thaiDate = `วัน${THAI_DAYS[now.getDay()]} ${now.getDate()} ${THAI_MONTHS[now.getMonth()]} ${now.getFullYear() + 543}`;
  const effectiveBrightness = Math.max(0, 100 - dimmer.dimLevel);

  return (
    <div className="relative h-full w-full overflow-y-auto lg:overflow-hidden">
      {/* Subtle tactical topographic background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.22]"
        style={{backgroundImage: `url(${TOPO_BG})`}}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B0D0F]/70 via-[#0B0D0F]/82 to-[#0B0D0F]"
      />

      <div className="relative z-10 h-full max-w-[1440px] mx-auto px-4 py-4 lg:px-6 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT MAIN: Instrument Clock + Primary 2x3 App Grid */}
        <div className="lg:col-span-8 flex flex-col gap-5 min-h-0">
          {/* Tactical Instrument Header Panel */}
          <div className="bg-[#14181B]/95 border border-white/[0.08] rounded-xl px-5 py-4 lg:px-6 lg:py-5 flex flex-wrap items-center justify-between gap-5">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-[clamp(3.25rem,6vw,4.75rem)] font-semibold leading-none tracking-tight text-[#ECEEF0] tabular-nums">
                  {hh}:{mm}
                </span>
                <span className="font-mono text-lg text-[#66707A] tabular-nums">{ss}</span>
              </div>
              <p className="mt-1.5 text-sm text-[#939CA5]">{thaiDate}</p>
            </div>

            <div className="h-12 w-px bg-white/[0.08] hidden sm:block" aria-hidden="true" />

            {/* Real GPS Speed & Heading */}
            <div className="flex items-center gap-6">
              <div>
                <div className="text-xs text-[#939CA5]">ความเร็ว GPS</div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-display text-4xl font-semibold leading-none text-[#ECEEF0] tabular-nums">
                    {gps.status === 'active' && gps.speedKmh !== null ? gps.speedKmh : '—'}
                  </span>
                  <span className="font-mono text-xs text-[#66707A]">km/h</span>
                </div>
              </div>

              <div>
                <div className="text-xs text-[#939CA5]">ทิศทาง</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <Compass className="w-4 h-4 tac-accent-text" />
                  <span className="font-mono text-lg font-medium text-[#ECEEF0] tabular-nums">
                    {headingToCompass(gps.heading)}
                    {gps.heading !== null ? ` ${gps.heading}°` : ''}
                  </span>
                </div>
              </div>

              {gps.status !== 'active' && (
                <button
                  type="button"
                  onClick={onRequestGps}
                  className="min-h-[44px] px-3.5 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 tac-accent-text" />
                  เปิด GPS
                </button>
              )}
            </div>
          </div>

          {/* Primary Quick-Launch App Tiles */}
          <div className="flex-1 min-h-0 flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-medium text-[#939CA5]">แอปหลักประจำรถ</h2>
              <button
                type="button"
                onClick={() => onNavigate('apps')}
                className="text-xs text-[#939CA5] hover:text-[#ECEEF0] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                จัดการรายการแอป
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 content-start lg:content-stretch">
              {visibleApps.slice(0, 8).map((app) => {
                const isExternal = app.actionType === 'external' || app.actionType === 'intent';
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => onLaunchApp(app)}
                    className="group relative min-h-[122px] flex flex-col justify-between text-left rounded-xl bg-[#14181B]/95 border border-white/[0.08] p-4 hover:bg-[#1B2025] hover:border-white/20 active:scale-[0.98] transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A24]"
                  >
                    <div className="flex items-start justify-between w-full">
                      <div className="w-11 h-11 rounded-lg bg-[#1B2025] border border-white/[0.08] flex items-center justify-center group-hover:tac-accent-border transition-colors">
                        <AppIcon icon={app.icon} className="w-5 h-5 tac-accent-text" />
                      </div>
                      {isExternal && (
                        <ExternalLink className="w-3.5 h-3.5 text-[#66707A] group-hover:text-[#939CA5] transition-colors" />
                      )}
                    </div>

                    <div className="mt-3">
                      <div className="text-base font-semibold leading-tight text-[#ECEEF0] truncate">
                        {app.name}
                      </div>
                      <div className="mt-1 text-[11px] text-[#939CA5] truncate">{app.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT RAIL: Instant Night Dimmer + Audio Console + Install */}
        <div className="lg:col-span-4 flex flex-col gap-5 min-h-0">
          {/* Quick Night Dimmer Control */}
          <div className="bg-[#14181B]/95 border border-white/[0.08] rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {dimmer.dimLevel >= 40 ? (
                  <Moon className="w-4 h-4 tac-accent-text" />
                ) : (
                  <Sun className="w-4 h-4 tac-accent-text" />
                )}
                <h2 className="text-sm font-semibold text-[#ECEEF0]">หรี่แสงหน้าจอ</h2>
              </div>
              <span className="font-mono text-sm font-medium tac-accent-text tabular-nums">
                {effectiveBrightness}%
              </span>
            </div>

            <div>
              <input
                type="range"
                min={0}
                max={88}
                step={1}
                value={dimmer.dimLevel}
                onChange={(e) => onUpdateDimmer({dimLevel: Number(e.target.value)})}
                aria-label="ระดับการหรี่แสงหน้าจอ"
                className="tac-slider w-full"
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#66707A] font-mono tabular-nums">
                <span>มืดสุด 12%</span>
                <span>ปกติ 100%</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {DIMMER_PRESETS.slice(0, 3).map((preset) => {
                const active = dimmer.dimLevel === preset.level && dimmer.tint === preset.tint;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateDimmer({dimLevel: preset.level, tint: preset.tint})}
                    className={`min-h-[44px] px-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                        : 'bg-[#1B2025] border-white/[0.06] text-[#939CA5] hover:text-[#ECEEF0]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateDimmer({
                    tint: dimmer.tint === 'nvg' ? 'neutral' : 'nvg',
                    dimLevel: dimmer.tint === 'nvg' ? 12 : Math.max(dimmer.dimLevel, 62),
                  })
                }
                className={`min-h-[44px] px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  dimmer.tint === 'nvg'
                    ? 'bg-[#DC2626]/20 border-[#DC2626]/60 text-[#FCA5A5]'
                    : 'bg-[#1B2025] border-white/[0.06] text-[#939CA5] hover:text-[#ECEEF0]'
                }`}
              >
                {dimmer.tint === 'nvg' ? 'ปิดแสงแดง NVG' : 'โหมดแสงแดง NVG'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateDimmer({stealthActive: true})}
                className="min-h-[44px] px-3 rounded-lg text-xs font-medium bg-[#0B0D0F] border border-white/10 text-[#ECEEF0] hover:border-white/25 transition-colors whitespace-nowrap cursor-pointer"
              >
                พักจอสนิท
              </button>
            </div>
          </div>

          {/* Quick Audio DSP Mini Console */}
          <div className="bg-[#14181B]/95 border border-white/[0.08] rounded-xl p-5 flex flex-col gap-4 flex-1 justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 tac-accent-text" />
                  <h2 className="text-sm font-semibold text-[#ECEEF0]">ระบบเสียงในรถ</h2>
                </div>
                <span className="text-xs text-[#939CA5] font-mono tabular-nums">
                  {audio.presetName} · {audio.volume}%
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                value={audio.volume}
                onChange={(e) => onUpdateAudio({volume: Number(e.target.value)})}
                aria-label="ระดับเสียงหลัก"
                className="tac-slider w-full"
              />

              {/* Compact 10-band EQ preview bars */}
              <div className="h-16 flex items-end justify-between gap-1.5 px-1">
                {audio.bands.map((gain, i) => {
                  const pct = Math.max(12, Math.min(100, ((gain + 12) / 24) * 100));
                  return (
                    <div
                      key={i}
                      className="flex-1 h-full flex items-end bg-white/[0.04] rounded-sm overflow-hidden"
                    >
                      <div
                        className="w-full tac-accent-bg opacity-80 transition-all duration-150"
                        style={{height: `${pct}%`}}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={onToggleTestTone}
                className={`min-h-[46px] px-3 rounded-lg text-xs font-medium border flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isTestTonePlaying
                    ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                    : 'bg-[#1B2025] border-white/[0.08] text-[#ECEEF0] hover:border-white/20'
                }`}
              >
                {isTestTonePlaying ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    หยุดเสียงทดสอบ
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    ลองฟัง EQ
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('audio')}
                className="min-h-[46px] px-3 rounded-lg text-xs font-medium bg-[#1B2025] border border-white/[0.08] text-[#ECEEF0] hover:border-white/25 flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 tac-accent-text" />
                ปรับ EQ / DSP
              </button>
            </div>
          </div>

          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}
