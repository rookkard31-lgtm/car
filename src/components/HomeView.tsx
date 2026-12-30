import {
  ChevronRight,
  Compass,
  Disc3,
  ExternalLink,
  Minus,
  Moon,
  Navigation,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Sun,
  Volume2,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {
  AudioSettings,
  DimmerSettings,
  GpsSnapshot,
  LauncherApp,
  ViewId,
} from '../types/launcher';
import type {MusicTrack} from '../utils/musicLibrary';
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
  currentTrack: MusicTrack | null;
  isMusicPlaying: boolean;
  trackCount: number;
  onToggleMusicPlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onNavigate: (view: ViewId) => void;
  onLaunchApp: (app: LauncherApp) => void;
  onUpdateDimmer: (patch: Partial<DimmerSettings>) => void;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onRequestGps: () => void;
}

export function HomeView({
  apps,
  dimmer,
  audio,
  gps,
  currentTrack,
  isMusicPlaying,
  trackCount,
  onToggleMusicPlay,
  onPrevTrack,
  onNextTrack,
  onNavigate,
  onLaunchApp,
  onUpdateDimmer,
  onUpdateAudio,
  onRequestGps,
}: HomeViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [showAllApps, setShowAllApps] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const visibleApps = apps.filter((a) => a.enabled);
  const displayedApps = showAllApps ? visibleApps : visibleApps.slice(0, 6);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const thaiDate = `วัน${THAI_DAYS[now.getDay()]} ${now.getDate()} ${THAI_MONTHS[now.getMonth()]} ${now.getFullYear() + 543}`;
  const effectiveBrightness = Math.max(12, 100 - dimmer.dimLevel);

  return (
    <div className="relative h-full w-full overflow-y-auto">
      {/* Subtle tactical topographic background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-[0.18]"
        style={{backgroundImage: `url(${TOPO_BG})`}}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#0B0D0F]/70 via-[#0B0D0F]/84 to-[#0B0D0F]"
      />

      <div className="relative z-10 min-h-full max-w-[1440px] mx-auto px-4 py-3 xl:px-7 xl:py-6 flex flex-col gap-3.5 xl:gap-6">
        {/* TOP STRIP: Large Readable Clock + GPS Speed */}
        <div className="bg-[#14181B]/95 border border-white/[0.08] rounded-2xl px-5 py-3.5 xl:px-6 xl:py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5">
            <div className="font-display text-5xl xl:text-7xl font-bold leading-none tracking-tight text-[#ECEEF0] tabular-nums">
              {hh}:{mm}
            </div>
            <p className="mt-1 text-sm xl:text-lg text-[#A5AEB7] font-medium">{thaiDate}</p>
          </div>

          <div className="md:col-span-7 grid grid-cols-3 gap-4 items-center">
            <div>
              <div className="text-sm text-[#A5AEB7]">ความเร็ว GPS</div>
              <div className="mt-1 flex items-baseline space-x-1.5">
                <span className="font-display text-4xl lg:text-5xl font-bold leading-none text-[#ECEEF0] tabular-nums">
                  {gps.status === 'active' && gps.speedKmh !== null ? gps.speedKmh : '—'}
                </span>
                <span className="font-mono text-sm text-[#7C8690]">km/h</span>
              </div>
            </div>

            <div>
              <div className="text-sm text-[#A5AEB7]">ทิศทาง</div>
              <div className="mt-1 flex items-center space-x-2">
                <Compass className="w-6 h-6 tac-accent-text shrink-0" />
                <span className="font-mono text-2xl font-semibold text-[#ECEEF0] tabular-nums">
                  {headingToCompass(gps.heading)}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              {gps.status !== 'active' ? (
                <button
                  type="button"
                  onClick={onRequestGps}
                  className="min-h-[54px] px-5 rounded-xl bg-[#1B2025] border border-white/15 text-base font-semibold text-[#ECEEF0] hover:border-white/30 flex items-center space-x-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Navigation className="w-5 h-5 tac-accent-text shrink-0" />
                  <span>เปิด GPS</span>
                </button>
              ) : (
                <div className="text-right">
                  <div className="text-sm text-[#A5AEB7]">สัญญาณ</div>
                  <div className="text-base font-semibold tac-accent-text mt-1">พร้อมใช้งาน</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* MAIN SPLIT: Spacious 3x2 Big App Grid + USB Music & Quick Controls */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 xl:gap-6 items-start">
          {/* LEFT: Oversized Easy-Tap App Launcher Tiles */}
          <div className="lg:col-span-8 flex flex-col gap-2.5 xl:gap-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base xl:text-lg font-semibold text-[#ECEEF0]">แอปหลัก</h2>
              <div className="flex items-center space-x-4">
                {visibleApps.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllApps((v) => !v)}
                    className="min-h-[38px] px-2 rounded-lg text-sm xl:text-base font-medium tac-accent-text hover:opacity-80 whitespace-nowrap cursor-pointer"
                  >
                    {showAllApps ? 'ย่อเหลือ 6 แอป' : `ดูทั้งหมด (${visibleApps.length})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('apps')}
                  className="min-h-[38px] px-2 text-sm xl:text-base font-medium text-[#A5AEB7] hover:text-[#ECEEF0] flex items-center space-x-1 whitespace-nowrap cursor-pointer"
                >
                  <span>จัดการแอป</span>
                  <ChevronRight className="w-4 h-4 xl:w-5 xl:h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 xl:gap-5">
              {displayedApps.map((app) => {
                const isExternal = app.actionType === 'external' || app.actionType === 'intent';
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => onLaunchApp(app)}
                    className="group relative min-h-[140px] xl:min-h-[164px] flex flex-col justify-between text-left rounded-2xl bg-[#14181B]/95 border border-white/[0.08] p-4 xl:p-5 hover:bg-[#1B2025] hover:border-white/25 active:scale-[0.98] transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A24]"
                  >
                    <div className="flex items-start justify-between w-full">
                      <div className="w-12 h-12 xl:w-14 xl:h-14 rounded-xl bg-[#1B2025] border border-white/10 flex items-center justify-center group-hover:tac-accent-border transition-colors">
                        <AppIcon icon={app.icon} className="w-7 h-7 xl:w-8 xl:h-8 tac-accent-text" strokeWidth={1.85} />
                      </div>
                      {isExternal && (
                        <ExternalLink className="w-4 h-4 xl:w-5 xl:h-5 text-[#7C8690] group-hover:text-[#ECEEF0] transition-colors" />
                      )}
                    </div>

                    <div className="mt-3">
                      <div className="text-lg xl:text-xl font-bold leading-tight text-[#ECEEF0] truncate">
                        {app.name}
                      </div>
                      <div className="mt-1 text-xs xl:text-sm text-[#A5AEB7] truncate">{app.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Big USB Music Mini Deck + Easy Volume & Dimmer Controls */}
          <div className="lg:col-span-4 flex flex-col gap-3.5 xl:gap-5">
            {/* Now Playing USB Music Card */}
            <div className="bg-[#14181B]/95 border border-white/[0.08] rounded-2xl p-4 xl:p-5 flex flex-col gap-3 xl:gap-4">
              <button
                type="button"
                onClick={() => onNavigate('music')}
                className="w-full text-left flex items-center space-x-4 cursor-pointer"
              >
                <div className="w-14 h-14 rounded-xl bg-[#1B2025] border border-white/10 flex items-center justify-center shrink-0">
                  <Disc3
                    className={`w-8 h-8 tac-accent-text ${isMusicPlaying ? 'animate-spin' : ''}`}
                    style={{animationDuration: '6s'}}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-[#A5AEB7]">
                    {currentTrack ? 'กำลังเล่นจาก USB' : `เพลง USB · ${trackCount} เพลง`}
                  </div>
                  <div className="text-base xl:text-lg font-bold text-[#ECEEF0] truncate mt-0.5">
                    {currentTrack ? currentTrack.title : 'เปิดเพลง USB'}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#7C8690] shrink-0" />
              </button>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={onPrevTrack}
                  disabled={trackCount === 0}
                  aria-label="เพลงก่อนหน้า"
                  className="min-h-[50px] xl:min-h-[56px] rounded-xl bg-[#1B2025] border border-white/10 text-[#ECEEF0] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  <SkipBack className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => (trackCount === 0 ? onNavigate('music') : onToggleMusicPlay())}
                  aria-label={isMusicPlaying ? 'หยุดชั่วคราว' : 'เล่นเพลง USB'}
                  className="min-h-[50px] xl:min-h-[56px] rounded-xl tac-accent-bg text-[#0B0D0F] flex items-center justify-center cursor-pointer"
                >
                  {isMusicPlaying ? (
                    <Pause className="w-7 h-7 fill-current" />
                  ) : (
                    <Play className="w-7 h-7 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onNextTrack}
                  disabled={trackCount === 0}
                  aria-label="เพลงถัดไป"
                  className="min-h-[50px] xl:min-h-[56px] rounded-xl bg-[#1B2025] border border-white/10 text-[#ECEEF0] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  <SkipForward className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Big Easy Volume & Dimmer Controls */}
            <div className="bg-[#14181B]/95 border border-white/[0.08] rounded-2xl p-4 xl:p-5 flex flex-col gap-3.5 xl:gap-5">
              {/* Volume +/- */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-sm xl:text-base font-semibold text-[#ECEEF0]">
                    <Volume2 className="w-5 h-5 tac-accent-text" />
                    <span>เสียง</span>
                  </div>
                  <span className="font-mono text-base xl:text-lg font-semibold tac-accent-text tabular-nums">
                    {audio.volume}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateAudio({volume: Math.max(0, audio.volume - 5)})}
                    aria-label="ลดเสียง"
                    className="min-h-[48px] xl:min-h-[52px] rounded-xl bg-[#1B2025] border border-white/10 text-[#ECEEF0] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-5 h-5 xl:w-6 xl:h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('audio')}
                    className="min-h-[48px] xl:min-h-[52px] rounded-xl bg-[#1B2025] border border-white/10 text-sm font-semibold text-[#ECEEF0] flex items-center justify-center whitespace-nowrap cursor-pointer"
                  >
                    ปรับ EQ
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateAudio({volume: Math.min(100, audio.volume + 5)})}
                    aria-label="เพิ่มเสียง"
                    className="min-h-[48px] xl:min-h-[52px] rounded-xl bg-[#1B2025] border border-white/10 text-[#ECEEF0] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-5 h-5 xl:w-6 xl:h-6" />
                  </button>
                </div>
              </div>

              {/* Brightness Quick Presets */}
              <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-base font-semibold text-[#ECEEF0]">
                    {dimmer.dimLevel >= 40 ? (
                      <Moon className="w-5 h-5 tac-accent-text" />
                    ) : (
                      <Sun className="w-5 h-5 tac-accent-text" />
                    )}
                    <span>แสงจอ</span>
                  </div>
                  <span className="font-mono text-lg font-semibold tac-accent-text tabular-nums">
                    {effectiveBrightness}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateDimmer({dimLevel: 0, tint: 'neutral'})}
                    className={`min-h-[48px] xl:min-h-[52px] rounded-xl text-sm font-semibold border whitespace-nowrap cursor-pointer ${
                      dimmer.dimLevel < 20 && dimmer.tint === 'neutral'
                        ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                        : 'bg-[#1B2025] border-white/10 text-[#ECEEF0]'
                    }`}
                  >
                    กลางวัน
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateDimmer({dimLevel: 58, tint: 'warm'})}
                    className={`min-h-[48px] xl:min-h-[52px] rounded-xl text-sm font-semibold border whitespace-nowrap cursor-pointer ${
                      dimmer.dimLevel >= 40 && dimmer.tint === 'warm'
                        ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                        : 'bg-[#1B2025] border-white/10 text-[#ECEEF0]'
                    }`}
                  >
                    กลางคืน
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateDimmer({stealthActive: true})}
                    className="min-h-[48px] xl:min-h-[52px] rounded-xl text-sm font-semibold bg-[#0B0D0F] border border-white/15 text-[#ECEEF0] whitespace-nowrap cursor-pointer"
                  >
                    พักจอ
                  </button>
                </div>
              </div>
            </div>

            <PWAInstallButton />
          </div>
        </div>
      </div>
    </div>
  );
}
