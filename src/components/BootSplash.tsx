import {type CSSProperties, useEffect, useState} from 'react';
import {DEFAULT_BOOT_EMBLEM} from '../data/defaults';
import type {BootSettings} from '../types/launcher';

interface BootSplashProps {
  boot: BootSettings;
  isNvgMode: boolean;
  onFinish: () => void;
}

export function BootSplash({boot, isNvgMode, onFinish}: BootSplashProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const duration = Math.max(1000, Math.min(4000, boot.durationMs));
    const fadeLead = 360;
    const fadeTimer = window.setTimeout(() => setFading(true), Math.max(400, duration - fadeLead));
    const endTimer = window.setTimeout(onFinish, duration);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        setFading(true);
        window.setTimeout(onFinish, 160);
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(endTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [boot.durationMs, onFinish]);

  const handleSkip = () => {
    if (fading) return;
    setFading(true);
    window.setTimeout(onFinish, 160);
  };

  const logoSrc = boot.customLogoDataUrl || DEFAULT_BOOT_EMBLEM;

  return (
    <button
      type="button"
      onClick={handleSkip}
      aria-label="แตะเพื่อเข้าสู่หน้าหลักทันที"
      className={`fixed inset-0 z-[980] flex flex-col items-center justify-center bg-[#060708] transition-opacity duration-350 cursor-pointer focus:outline-none ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle tactical radial vignette behind emblem */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isNvgMode
            ? 'radial-gradient(circle at 50% 44%, rgba(185, 22, 22, 0.14) 0%, rgba(6, 7, 8, 1) 62%)'
            : 'radial-gradient(circle at 50% 44%, rgba(229, 154, 36, 0.08) 0%, rgba(6, 7, 8, 1) 60%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center px-6 animate-boot-reveal">
        {/* Emblem container with seamless dark matte blending */}
        <div className="w-40 h-40 sm:w-48 sm:h-48 lg:w-56 lg:h-56 flex items-center justify-center overflow-hidden rounded-2xl">
          <img
            src={logoSrc}
            alt={boot.title || 'โลโก้เปิดเครื่อง'}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-contain select-none ${
              !boot.customLogoDataUrl ? 'mix-blend-lighten' : ''
            } ${isNvgMode ? 'sepia saturate-200 hue-rotate-[-45deg] brightness-90' : ''}`}
          />
        </div>

        {/* Display Wordmark */}
        {boot.title.trim() && (
          <h1
            className={`mt-5 font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-[0.22em] pl-[0.22em] select-none ${
              isNvgMode ? 'text-[#E5484D]' : 'text-[#ECEEF0]'
            }`}
          >
            {boot.title}
          </h1>
        )}

        {/* Quiet subtitle */}
        {boot.subtitle.trim() && (
          <p className="mt-2 text-xs sm:text-sm tracking-[0.06em] text-[#8C959E] select-none">
            {boot.subtitle}
          </p>
        )}

        {/* Minimal hairline ignition sweep */}
        <div className="mt-7 w-44 sm:w-52 h-[2px] bg-white/[0.08] overflow-hidden rounded-full">
          <div
            className="h-full w-full tac-accent-bg animate-boot-sweep"
            style={{'--boot-duration': `${Math.max(1000, Math.min(4000, boot.durationMs))}ms`} as CSSProperties}
          />
        </div>
      </div>

      <span className="absolute bottom-7 text-[11px] text-white/25 select-none">
        แตะหน้าจอเพื่อข้าม
      </span>
    </button>
  );
}
