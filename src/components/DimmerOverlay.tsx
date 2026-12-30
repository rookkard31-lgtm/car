import {useEffect, useState} from 'react';
import type {DimmerSettings, GpsSnapshot} from '../types/launcher';

interface DimmerOverlayProps {
  dimmer: DimmerSettings;
  gps: GpsSnapshot;
  onWakeStealth: () => void;
}

export function DimmerOverlay({dimmer, gps, onWakeStealth}: DimmerOverlayProps) {
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    if (!dimmer.stealthActive) return;
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [dimmer.stealthActive]);

  const blackOpacity = Math.max(0, Math.min(0.88, dimmer.dimLevel / 100));
  const warmOpacity =
    dimmer.tint === 'warm'
      ? Math.max(0.08, Math.min(0.32, (dimmer.warmth / 100) * 0.28 + dimmer.dimLevel * 0.001))
      : 0;
  const nvgOpacity = dimmer.tint === 'nvg' ? Math.max(0.18, Math.min(0.42, 0.16 + dimmer.dimLevel * 0.0025)) : 0;

  const hh = String(clock.getHours()).padStart(2, '0');
  const mm = String(clock.getMinutes()).padStart(2, '0');

  return (
    <>
      {/* Hardware-independent ultra-low brightness attenuation layer */}
      {blackOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[900] transition-opacity duration-200"
          style={{backgroundColor: `rgba(0, 0, 0, ${blackOpacity})`}}
        />
      )}

      {/* Blue-light cut warm amber layer */}
      {warmOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[901] transition-opacity duration-200"
          style={{
            backgroundColor: `rgba(180, 92, 16, ${warmOpacity})`,
            mixBlendMode: 'multiply',
          }}
        />
      )}

      {/* Tactical Red Night-Vision (NVG) layer to preserve night adaptation */}
      {nvgOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[902] transition-opacity duration-200"
          style={{
            backgroundColor: `rgba(185, 22, 22, ${nvgOpacity})`,
            mixBlendMode: 'multiply',
          }}
        />
      )}

      {/* Pitch-black Stealth Screen Mode — faint clock & speed only, tap anywhere to wake */}
      {dimmer.stealthActive && (
        <button
          type="button"
          onClick={onWakeStealth}
          aria-label="แตะหน้าจอเพื่อกลับสู่หน้าหลัก"
          className="fixed inset-0 z-[990] flex flex-col items-center justify-center bg-[#020202] cursor-pointer focus:outline-none"
        >
          <div
            className="font-display text-[clamp(5.5rem,18vw,11rem)] font-semibold leading-none tracking-tight tabular-nums select-none"
            style={{color: dimmer.tint === 'nvg' ? 'rgba(220, 48, 48, 0.42)' : 'rgba(229, 154, 36, 0.32)'}}
          >
            {hh}:{mm}
          </div>
          {gps.status === 'active' && gps.speedKmh !== null && (
            <div
              className="mt-4 font-mono text-2xl tabular-nums select-none"
              style={{color: dimmer.tint === 'nvg' ? 'rgba(220, 48, 48, 0.32)' : 'rgba(229, 154, 36, 0.25)'}}
            >
              {gps.speedKmh} km/h
            </div>
          )}
          <span className="mt-10 text-xs text-white/20 select-none">
            แตะหน้าจอตรงไหนก็ได้เพื่อเปิดจอ
          </span>
        </button>
      )}
    </>
  );
}
