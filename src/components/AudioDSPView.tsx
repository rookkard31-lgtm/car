import {
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import {useMemo, useRef, useState} from 'react';
import {EQ_BANDS, EQ_PRESETS} from '../data/defaults';
import type {AudioSettings} from '../types/launcher';
import {audioEngine} from '../utils/audioEngine';
import type {NativeCapabilities} from '../utils/nativeBridge';

const CABIN_BLUEPRINT = '/src/assets/images/car_cabin_topdown_1798624723358.jpg';

interface AudioDSPViewProps {
  audio: AudioSettings;
  nativeCaps: NativeCapabilities;
  isTestTonePlaying: boolean;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onToggleTestTone: () => void;
  onOpenAudioPanel: () => void;
}

export function AudioDSPView({
  audio,
  nativeCaps,
  isTestTonePlaying,
  onUpdateAudio,
  onToggleTestTone,
  onOpenAudioPanel,
}: AudioDSPViewProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [localTrackName, setLocalTrackName] = useState<string | null>(null);
  const [localTrackUrl, setLocalTrackUrl] = useState<string | null>(null);

  const curvePath = useMemo(() => {
    const w = 600;
    const h = 110;
    const pts = audio.bands.map((g, i) => {
      const x = (i / (audio.bands.length - 1)) * w;
      const y = h / 2 - (g / 12) * (h * 0.42);
      return {x, y};
    });
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const cx = (pts[i - 1].x + pts[i].x) / 2;
      d += ` Q ${pts[i - 1].x} ${pts[i - 1].y}, ${cx} ${(pts[i - 1].y + pts[i].y) / 2}`;
    }
    const last = pts[pts.length - 1];
    d += ` T ${last.x} ${last.y}`;
    return d;
  }, [audio.bands]);

  const updateStageFromPointer = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Blueprint car faces LEFT (front left of image, rear right of image)
    // Wait: horizontal = front/rear OR vertical? Let's inspect blueprint: car faces left!
    // Left side = Front, Right side = Rear; Top = Left door, Bottom = Right door (RHD driver bottom!)
    const normX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const fader = Number(((0.5 - normX) * 2).toFixed(2)); // +1 front (left), -1 rear (right)
    const balance = Number(((normY - 0.5) * 2).toFixed(2)); // -1 left side (top), +1 right side (bottom)
    onUpdateAudio({fader, balance});
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localTrackUrl) URL.revokeObjectURL(localTrackUrl);
    const url = URL.createObjectURL(file);
    setLocalTrackUrl(url);
    setLocalTrackName(file.name);
    window.setTimeout(() => {
      if (audioElRef.current) {
        audioEngine.attachAudioElement(audioElRef.current, audio);
      }
    }, 50);
  };

  const stageDotX = (0.5 - audio.fader / 2) * 100;
  const stageDotY = (0.5 + audio.balance / 2) * 100;

  return (
    <div className="h-full max-w-[1440px] mx-auto px-4 py-4 lg:px-6 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto lg:overflow-hidden">
      {/* LEFT: 10-Band Graphic EQ & Response Curve */}
      <div className="lg:col-span-8 flex flex-col gap-4 min-h-0">
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 flex flex-col gap-5 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#ECEEF0]">อีควอไลเซอร์ 10 แบนด์ (DSP)</h2>
              <p className="text-xs text-[#939CA5] mt-0.5">
                ค่าที่ปรับบันทึกอัตโนมัติในเครื่องและประมวลผลจริงผ่าน Web Audio API
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTestTone}
                className={`min-h-[42px] px-3.5 rounded-lg text-xs font-medium border flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isTestTonePlaying
                    ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                    : 'bg-[#1B2025] border-white/10 text-[#ECEEF0] hover:border-white/25'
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
                    เปิดเสียงทดสอบ
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onUpdateAudio({presetName: 'Flat', bands: [...EQ_PRESETS.Flat], subwoofer: 0, loudness: false})}
                className="min-h-[42px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#939CA5] hover:text-[#ECEEF0] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                รีเซ็ต
              </button>
            </div>
          </div>

          {/* Preset Selector */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {Object.keys(EQ_PRESETS).map((name) => {
              const active = audio.presetName === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => onUpdateAudio({presetName: name, bands: [...EQ_PRESETS[name]]})}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                      : 'bg-[#1B2025] border-white/[0.06] text-[#939CA5] hover:text-[#ECEEF0]'
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>

          {/* Live SVG Frequency Curve */}
          <div className="h-[110px] w-full rounded-lg bg-[#0B0D0F] border border-white/[0.06] overflow-hidden relative">
            <svg viewBox="0 0 600 110" preserveAspectRatio="none" className="w-full h-full">
              <line x1="0" y1="27.5" x2="600" y2="27.5" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
              <line x1="0" y1="55" x2="600" y2="55" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="0" y1="82.5" x2="600" y2="82.5" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
              <path d={curvePath} fill="none" stroke="var(--tac-accent)" strokeWidth="2.5" />
            </svg>
            <div className="absolute top-2 left-2.5 font-mono text-[10px] text-[#66707A]">+12 dB</div>
            <div className="absolute bottom-2 left-2.5 font-mono text-[10px] text-[#66707A]">-12 dB</div>
          </div>

          {/* 10 Vertical Touch Sliders */}
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[560px] grid grid-cols-10 gap-1.5 items-end justify-items-center pt-2">
              {EQ_BANDS.map((band, idx) => {
                const val = audio.bands[idx] ?? 0;
                return (
                  <div key={band.freq} className="flex flex-col items-center gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-[#ECEEF0]">
                      {val > 0 ? `+${val}` : val}
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={val}
                      aria-label={`${band.label} Hz`}
                      onChange={(e) => {
                        const next = [...audio.bands];
                        next[idx] = Number(e.target.value);
                        onUpdateAudio({presetName: 'Custom', bands: next});
                      }}
                      className="tac-eq-slider"
                    />
                    <span className="font-mono text-[11px] text-[#939CA5]">{band.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Local Audio Player (USB / Phone MP3 through real DSP) */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="text-xs text-[#939CA5]">เล่นไฟล์เสียงจาก USB / เครื่องผ่านตัวปรับ DSP</div>
            <div className="text-sm font-medium text-[#ECEEF0] truncate mt-0.5">
              {localTrackName ?? 'ยังไม่ได้เลือกไฟล์เพลง (รองรับ MP3, WAV, M4A)'}
            </div>
          </div>
          <label className="min-h-[44px] px-4 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0">
            <Upload className="w-4 h-4 tac-accent-text" />
            เลือกไฟล์เพลง
            <input type="file" accept="audio/*" onChange={handleFileChange} className="hidden" />
          </label>
          {localTrackUrl && (
            <audio
              ref={audioElRef}
              src={localTrackUrl}
              controls
              className="w-full h-10 mt-1"
              onPlay={() => {
                if (audioElRef.current) audioEngine.attachAudioElement(audioElRef.current, audio);
              }}
            />
          )}
        </div>
      </div>

      {/* RIGHT: Sound Stage XY Pad + Subwoofer + Master + Time Alignment */}
      <div className="lg:col-span-4 flex flex-col gap-4 min-h-0 overflow-y-auto">
        {/* Cabin Sound Stage */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#ECEEF0]">จุดศูนย์กลางเสียง (Fader / Balance)</h3>
            <button
              type="button"
              onClick={() => onUpdateAudio({fader: 0, balance: 0})}
              className="text-xs text-[#939CA5] hover:text-[#ECEEF0] cursor-pointer"
            >
              กึ่งกลาง
            </button>
          </div>

          <div
            ref={stageRef}
            role="slider"
            aria-label="ตำแหน่งเสียงในห้องโดยสาร"
            aria-valuenow={Math.round(audio.fader * 100)}
            tabIndex={0}
            onPointerDown={(e) => {
              setDragging(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              updateStageFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!dragging) return;
              updateStageFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => setDragging(false)}
            className="relative aspect-[16/9] w-full rounded-lg overflow-hidden bg-[#0B0D0F] border border-white/10 select-none touch-none cursor-crosshair"
          >
            <img
              src={CABIN_BLUEPRINT}
              alt="แผนผังห้องโดยสารรถยนต์สำหรับปรับจุดเสียง"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-80 pointer-events-none"
            />
            <div className="absolute top-1.5 left-1/2 -translate-x-1/2 text-[10px] font-mono text-[#939CA5] pointer-events-none">
              L ซ้าย
            </div>
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[10px] font-mono text-[#939CA5] pointer-events-none">
              R ขวา
            </div>
            <div className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#939CA5] pointer-events-none">
              หน้า
            </div>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#939CA5] pointer-events-none">
              หลัง
            </div>

            {/* Focal Sound Dot */}
            <div
              className="absolute w-7 h-7 -ml-3.5 -mt-3.5 rounded-full border-2 tac-accent-border bg-[#0B0D0F]/60 flex items-center justify-center pointer-events-none transition-[left,top] duration-75"
              style={{left: `${stageDotX}%`, top: `${stageDotY}%`}}
            >
              <div className="w-2.5 h-2.5 rounded-full tac-accent-bg" />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs font-mono text-[#939CA5] tabular-nums">
            <span>Fader: {audio.fader > 0 ? `F+${Math.round(audio.fader * 10)}` : audio.fader < 0 ? `R+${Math.round(-audio.fader * 10)}` : '0'}</span>
            <span>Balance: {audio.balance > 0 ? `R+${Math.round(audio.balance * 10)}` : audio.balance < 0 ? `L+${Math.round(-audio.balance * 10)}` : '0'}</span>
          </div>
        </div>

        {/* Subwoofer & Master Controls */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#ECEEF0] flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 tac-accent-text" />
                ระดับเสียงหลัก
              </span>
              <span className="font-mono text-[#939CA5] tabular-nums">{audio.volume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={audio.volume}
              onChange={(e) => onUpdateAudio({volume: Number(e.target.value)})}
              className="tac-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#ECEEF0]">ซับวูฟเฟอร์ / เบสเสริม</span>
              <span className="font-mono text-[#939CA5] tabular-nums">+{audio.subwoofer} dB</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={audio.subwoofer}
              onChange={(e) => onUpdateAudio({subwoofer: Number(e.target.value)})}
              className="tac-slider w-full"
            />
          </div>

          <button
            type="button"
            onClick={() => onUpdateAudio({loudness: !audio.loudness})}
            className={`w-full min-h-[46px] px-4 rounded-lg border text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
              audio.loudness
                ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                : 'bg-[#1B2025] border-white/[0.08] text-[#939CA5]'
            }`}
          >
            <span>โหมด Loudness (เปิดฟังเบาๆ ให้เสียงครบ)</span>
            <span className="font-mono text-xs">{audio.loudness ? 'ON' : 'OFF'}</span>
          </button>

          <div className="rounded-lg bg-[#0B0D0F] border border-white/[0.06] p-3.5 space-y-2.5">
            <div className="text-xs text-[#939CA5] leading-relaxed">
              {nativeCaps.isNative
                ? nativeCaps.globalEqSupported
                  ? `เชื่อมต่อเสียงระบบ Android แล้ว · ปรับ Global EQ ${nativeCaps.eqBandsCount} แบนด์ และระดับเสียงจริงได้`
                  : 'เชื่อมต่อระดับเสียงจริงแล้ว · เฟิร์มแวร์จอนี้แยกชิป DSP เฉพาะรุ่น กดเปิดเมนูเสียงโรงงานด้านล่างได้'
                : 'เมื่อติดตั้งเป็น .APK จะเชื่อมต่อระดับเสียงจริง (STREAM_MUSIC) และ Global EQ ของระบบ Android'}
            </div>
            {nativeCaps.isNative && (
              <button
                type="button"
                onClick={onOpenAudioPanel}
                className="w-full min-h-[42px] px-3 rounded-lg bg-[#1B2025] border tac-accent-border text-xs font-medium tac-accent-text flex items-center justify-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                เปิด EQ / ตั้งค่าเสียงของจอรถ
              </button>
            )}
          </div>
        </div>

        {/* Time Alignment */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-3">
          <div className="text-sm font-semibold text-[#ECEEF0]">Time Alignment (ms)</div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {(
              [
                {key: 'delayFrontLeft', label: 'หน้าซ้าย (FL)'},
                {key: 'delayFrontRight', label: 'หน้าขวา (FR)'},
                {key: 'delayRearLeft', label: 'หลังซ้าย (RL)'},
                {key: 'delayRearRight', label: 'หลังขวา (RR)'},
              ] as const
            ).map((ch) => (
              <div key={ch.key} className="space-y-1.5">
                <div className="flex justify-between text-[#939CA5]">
                  <span>{ch.label}</span>
                  <span className="font-mono text-[#ECEEF0] tabular-nums">{audio[ch.key].toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={0.1}
                  value={audio[ch.key]}
                  onChange={(e) => onUpdateAudio({[ch.key]: Number(e.target.value)})}
                  className="tac-slider w-full"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
