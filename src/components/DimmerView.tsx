import {Clock, Eye, Layers, Moon, ShieldCheck, Sun} from 'lucide-react';
import {DIMMER_PRESETS} from '../data/defaults';
import type {DimmerSettings, DimmerTint} from '../types/launcher';
import type {NativeCapabilities} from '../utils/nativeBridge';

interface DimmerViewProps {
  dimmer: DimmerSettings;
  nativeCaps: NativeCapabilities;
  overlayEnabled: boolean;
  onUpdateDimmer: (patch: Partial<DimmerSettings>) => void;
  onToggleOverlayEnabled: () => void;
  onRequestOverlayPermission: () => void;
  onRequestWriteSettingsPermission: () => void;
}

const TINT_OPTIONS: Array<{id: DimmerTint; label: string; desc: string}> = [
  {id: 'neutral', label: 'สีปกติ (Neutral)', desc: 'หรี่ความสว่างลงตรงๆ ไม่เปลี่ยนสีหน้าจอ'},
  {id: 'warm', label: 'ตัดแสงฟ้า (Warm Amber)', desc: 'กรองแสงขาวและฟ้าอมเหลืองอุ่น สบายตาตอนขับยาว'},
  {id: 'nvg', label: 'แสงแดง NVG (Tactical)', desc: 'รักษาการปรับสายตาในที่มืด ลดแสงสะท้อนกระจกหน้า'},
];

export function DimmerView({
  dimmer,
  nativeCaps,
  overlayEnabled,
  onUpdateDimmer,
  onToggleOverlayEnabled,
  onRequestOverlayPermission,
  onRequestWriteSettingsPermission,
}: DimmerViewProps) {
  const effectivePct = Math.max(0, 100 - dimmer.dimLevel);

  return (
    <div className="h-full max-w-[1440px] mx-auto px-4 py-4 lg:px-6 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto lg:overflow-hidden">
      {/* LEFT: Main Hardware-Independent Dimmer Engine */}
      <div className="lg:col-span-7 flex flex-col gap-5">
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-6 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[#ECEEF0]">ลดแสงหน้าจอระดับลึก (Extra Dim)</h2>
              <p className="text-xs text-[#939CA5] mt-1 leading-relaxed">
                ช่วยกดความสว่างหน้าจอแอนดรอยให้มืดลงกว่าค่าต่ำสุดของเครื่องได้ถึง 88% เพื่อไม่ให้แสบตาเวลากลางคืน
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="font-display text-5xl font-semibold leading-none tac-accent-text tabular-nums">
                {effectivePct}%
              </div>
              <div className="text-[11px] font-mono text-[#66707A] mt-1">ระดับแสงคงเหลือ</div>
            </div>
          </div>

          <div className="space-y-3">
            <input
              type="range"
              min={0}
              max={88}
              step={1}
              value={dimmer.dimLevel}
              onChange={(e) => onUpdateDimmer({dimLevel: Number(e.target.value)})}
              aria-label="ระดับการหรี่แสงเพิ่มเติม"
              className="tac-slider w-full"
            />
            <div className="flex items-center justify-between text-xs font-mono text-[#66707A] tabular-nums">
              <span>มืดสนิท (12%)</span>
              <span>ลดครึ่งหนึ่ง (50%)</span>
              <span>ปกติ (100%)</span>
            </div>
          </div>

          {/* Preset Quick Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {DIMMER_PRESETS.map((preset) => {
              const active = dimmer.dimLevel === preset.level && dimmer.tint === preset.tint;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdateDimmer({dimLevel: preset.level, tint: preset.tint})}
                  className={`min-h-[52px] px-2 rounded-lg border text-xs font-medium flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    active
                      ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                      : 'bg-[#1B2025] border-white/[0.06] text-[#939CA5] hover:text-[#ECEEF0]'
                  }`}
                >
                  <span>{preset.label}</span>
                  <span className="font-mono text-[10px] opacity-80 tabular-nums">{100 - preset.level}%</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => onUpdateDimmer({stealthActive: true})}
              className="flex-1 min-w-[200px] min-h-[54px] px-5 rounded-lg bg-[#0B0D0F] border border-white/15 text-sm font-semibold text-[#ECEEF0] hover:border-white/30 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Moon className="w-4 h-4 tac-accent-text" />
              พักจอดำสนิท (แสดงแค่นาฬิกาจางๆ)
            </button>

            <button
              type="button"
              onClick={() => onUpdateDimmer({dimLevel: 0, tint: 'neutral'})}
              className="min-h-[54px] px-5 rounded-lg bg-[#1B2025] border border-white/10 text-sm font-medium text-[#ECEEF0] hover:border-white/25 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Sun className="w-4 h-4" />
              คืนแสงปกติ
            </button>
          </div>
        </div>

        {/* Tint Modes */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 tac-accent-text" />
            <h3 className="text-sm font-semibold text-[#ECEEF0]">โทนสีกรองแสงกลางคืน</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {TINT_OPTIONS.map((opt) => {
              const active = dimmer.tint === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateDimmer({tint: opt.id})}
                  className={`min-h-[84px] p-4 text-left rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? opt.id === 'nvg'
                        ? 'bg-[#DC2626]/15 border-[#DC2626]/60'
                        : 'tac-accent-soft-bg tac-accent-border'
                      : 'bg-[#1B2025] border-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <div className={`text-sm font-semibold ${active ? (opt.id === 'nvg' ? 'text-[#FCA5A5]' : 'tac-accent-text') : 'text-[#ECEEF0]'}`}>
                    {opt.label}
                  </div>
                  <div className="mt-1.5 text-xs text-[#939CA5] leading-snug">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          {dimmer.tint === 'warm' && (
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-[#939CA5]">ความเข้มโทนอุ่นตัดแสงสีฟ้า</span>
                <span className="font-mono text-[#ECEEF0] tabular-nums">{dimmer.warmth}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={dimmer.warmth}
                onChange={(e) => onUpdateDimmer({warmth: Number(e.target.value)})}
                className="tac-slider w-full"
              />
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Auto Night Schedule + Readability Preview */}
      <div className="lg:col-span-5 flex flex-col gap-5">
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 tac-accent-text" />
              <h3 className="text-sm font-semibold text-[#ECEEF0]">ตั้งเวลาหรี่แสงอัตโนมัติ</h3>
            </div>
            <button
              type="button"
              onClick={() => onUpdateDimmer({autoSchedule: !dimmer.autoSchedule})}
              className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-medium cursor-pointer ${
                dimmer.autoSchedule
                  ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                  : 'bg-[#1B2025] border-white/10 text-[#939CA5]'
              }`}
            >
              {dimmer.autoSchedule ? 'เปิดทำงาน' : 'ปิด'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-xs text-[#939CA5]">เริ่มโหมดกลางคืน</span>
              <input
                type="time"
                value={dimmer.nightStart}
                onChange={(e) => onUpdateDimmer({nightStart: e.target.value})}
                className="w-full min-h-[46px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 font-mono text-sm text-[#ECEEF0]"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#939CA5]">สิ้นสุดโหมดกลางคืน</span>
              <input
                type="time"
                value={dimmer.nightEnd}
                onChange={(e) => onUpdateDimmer({nightEnd: e.target.value})}
                className="w-full min-h-[46px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 font-mono text-sm text-[#ECEEF0]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#939CA5]">ระดับการหรี่เมื่อเข้าช่วงกลางคืน</span>
              <span className="font-mono text-[#ECEEF0] tabular-nums">คงเหลือ {100 - dimmer.nightPresetLevel}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={85}
              value={dimmer.nightPresetLevel}
              onChange={(e) => onUpdateDimmer({nightPresetLevel: Number(e.target.value)})}
              className="tac-slider w-full"
            />
          </div>
        </div>

        {/* Real Android System-Wide Overlay & Backlight Control */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 tac-accent-text shrink-0" />
              <h3 className="text-sm font-semibold text-[#ECEEF0]">หรี่แสงทับทุกแอป (Android Overlay)</h3>
            </div>
            <button
              type="button"
              onClick={onToggleOverlayEnabled}
              aria-pressed={overlayEnabled}
              className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-medium shrink-0 cursor-pointer ${
                overlayEnabled
                  ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                  : 'bg-[#1B2025] border-white/10 text-[#939CA5]'
              }`}
            >
              {overlayEnabled ? 'เปิดทำงาน' : 'ปิด'}
            </button>
          </div>

          <p className="text-xs text-[#939CA5] leading-relaxed">
            {nativeCaps.isNative
              ? 'เมื่ออนุญาตสิทธิ์ครบ เลเยอร์ลดแสงและแสงไฟหน้าจอจะทำงานทับ Google Maps, YouTube และ CarPlay ตลอดเวลา'
              : 'โหมดนี้ทำงานจริงเมื่อติดตั้งไฟล์ .APK ลงจอแอนดรอย โดยจะสร้างเลเยอร์หรี่แสงทับทุกแอปพร้อมปรับไฟจอระบบให้อัตโนมัติ'}
          </p>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-[#0B0D0F] border border-white/[0.06] px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#ECEEF0] flex items-center gap-1.5">
                  <ShieldCheck
                    className={`w-3.5 h-3.5 shrink-0 ${
                      nativeCaps.overlayGranted ? 'tac-accent-text' : 'text-[#66707A]'
                    }`}
                  />
                  สิทธิ์แสดงทับแอปอื่น (Overlay)
                </div>
                <div className="text-[11px] text-[#939CA5] mt-0.5">
                  {nativeCaps.isNative
                    ? nativeCaps.overlayGranted
                      ? nativeCaps.overlayActive
                        ? 'อนุญาตแล้ว · กำลังหรี่แสงทับระบบ'
                        : 'อนุญาตแล้ว · พร้อมทำงาน'
                      : 'ยังไม่ได้อนุญาตสิทธิ์'
                    : 'ใช้บนแอป Android (.APK)'}
                </div>
              </div>
              {nativeCaps.isNative && !nativeCaps.overlayGranted && (
                <button
                  type="button"
                  onClick={onRequestOverlayPermission}
                  className="min-h-[38px] px-3 rounded-md tac-accent-bg text-[#0B0D0F] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  อนุญาตสิทธิ์
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg bg-[#0B0D0F] border border-white/[0.06] px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#ECEEF0] flex items-center gap-1.5">
                  <ShieldCheck
                    className={`w-3.5 h-3.5 shrink-0 ${
                      nativeCaps.writeSettingsGranted ? 'tac-accent-text' : 'text-[#66707A]'
                    }`}
                  />
                  สิทธิ์ปรับความสว่างหน้าจอจริง
                </div>
                <div className="text-[11px] text-[#939CA5] mt-0.5">
                  {nativeCaps.isNative
                    ? nativeCaps.writeSettingsGranted
                      ? 'อนุญาตแล้ว · คุม Backlight จริงได้'
                      : 'ยังไม่ได้อนุญาตสิทธิ์'
                    : 'ใช้บนแอป Android (.APK)'}
                </div>
              </div>
              {nativeCaps.isNative && !nativeCaps.writeSettingsGranted && (
                <button
                  type="button"
                  onClick={onRequestWriteSettingsPermission}
                  className="min-h-[38px] px-3 rounded-md tac-accent-bg text-[#0B0D0F] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  อนุญาตสิทธิ์
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
