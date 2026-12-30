/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Disc3,
  Home,
  Map as MapIcon,
  Maximize2,
  Moon,
  Settings,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {AppsManagerView} from './components/AppsManagerView';
import {AudioDSPView} from './components/AudioDSPView';
import {BootSplash} from './components/BootSplash';
import {BrowserView} from './components/BrowserView';
import {DimmerOverlay} from './components/DimmerOverlay';
import {DimmerView} from './components/DimmerView';
import {HomeView} from './components/HomeView';
import {MusicPlayerView} from './components/MusicPlayerView';
import {OfflineMapView} from './components/OfflineMapView';
import {OfflineIndicator} from './components/PWAControls';
import {YouTubeView} from './components/YouTubeView';
import {useLauncherState} from './hooks/useLauncherState';
import {useUsbMusicPlayer} from './hooks/useUsbMusicPlayer';
import type {LauncherApp, ViewId} from './types/launcher';
import {audioEngine} from './utils/audioEngine';
import {
  WEB_FALLBACK_CAPABILITIES,
  getNativeCapabilities,
  launchInstalledApp,
  openAudioEffectPanel,
  openDefaultLauncherSettings,
  openSystemSettings,
  requestOverlayPermission,
  requestWriteSettingsPermission,
  syncSystemAudio,
  syncSystemDimmer,
  type NativeCapabilities,
} from './utils/nativeBridge';

const NAV_ITEMS: Array<{id: ViewId; label: string; icon: typeof Home}> = [
  {id: 'home', label: 'หน้าหลัก', icon: Home},
  {id: 'music', label: 'เพลง USB', icon: Disc3},
  {id: 'map', label: 'แผนที่', icon: MapIcon},
  {id: 'audio', label: 'ปรับเสียง', icon: SlidersHorizontal},
  {id: 'apps', label: 'ตั้งค่า', icon: Settings},
];

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('home');
  const [toast, setToast] = useState<string | null>(null);
  const [isTestTonePlaying, setIsTestTonePlaying] = useState(false);

  const {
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
  } = useLauncherState();

  const [showBoot, setShowBoot] = useState<boolean>(() => boot.enabled);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [pipOpen, setPipOpen] = useState<boolean>(false);
  const [audioOnlyMode, setAudioOnlyMode] = useState<boolean>(false);
  const [nativeCaps, setNativeCaps] = useState<NativeCapabilities>(WEB_FALLBACK_CAPABILITIES);
  const [overlayEnabled, setOverlayEnabled] = useState<boolean>(true);
  const music = useUsbMusicPlayer(audio, nativeCaps.isNative);

  const refreshNativeCapabilities = () => {
    void getNativeCapabilities().then((caps) => {
      setNativeCaps(caps);
    });
  };

  // Detect native Android capabilities on boot and whenever returning from Android Settings
  useEffect(() => {
    refreshNativeCapabilities();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshNativeCapabilities();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Sync audio parameters live into Web Audio API DSP chain & Android system audio
  useEffect(() => {
    audioEngine.applySettings(audio);
    void syncSystemAudio(audio);
  }, [audio]);

  // Sync dimmer overlay & backlight brightness live into Android system service
  useEffect(() => {
    void syncSystemDimmer(dimmer, overlayEnabled).then((res) => {
      if (res) {
        setNativeCaps((prev) => ({
          ...prev,
          overlayGranted: res.overlayGranted,
          writeSettingsGranted: res.writeSettingsGranted,
          overlayActive: res.overlayActive,
        }));
      }
    });
  }, [dimmer, overlayEnabled]);

  // Wake stealth screen on Escape / Space key for bench testing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dimmer.stealthActive && (e.key === 'Escape' || e.key === ' ')) {
        e.preventDefault();
        setDimmer((prev) => ({...prev, stealthActive: false}));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dimmer.stealthActive, setDimmer]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const handleLaunchApp = (app: LauncherApp) => {
    if (app.actionType === 'internal') {
      setActiveView(app.target as ViewId);
      return;
    }
    if (nativeCaps.isNative && app.packageName) {
      void launchInstalledApp(app.packageName).then((launched) => {
        if (launched) {
          showToast(`เปิด ${app.name}`);
        } else if (app.actionType === 'intent') {
          window.location.href = app.target;
          showToast(`ไม่พบแอป ${app.name} (${app.packageName})`);
        } else {
          window.open(app.target, '_blank', 'noopener,noreferrer');
          showToast(`เปิด ${app.name}`);
        }
      });
      return;
    }
    if (app.actionType === 'intent') {
      showToast(`กำลังเรียกเปิด ${app.name}${app.packageName ? ` (${app.packageName})` : ''}`);
      window.location.href = app.target;
      return;
    }
    window.open(app.target, '_blank', 'noopener,noreferrer');
    showToast(`เปิด ${app.name}`);
  };

  const handleToggleNightQuick = () => {
    setDimmer((prev) => {
      const goingNight = prev.dimLevel < 40;
      return goingNight
        ? {...prev, dimLevel: prev.nightPresetLevel, tint: prev.nightPresetTint}
        : {...prev, dimLevel: 0, tint: 'neutral'};
    });
  };

  const handleToggleTestTone = () => {
    const playing = audioEngine.toggleTestTone(audio);
    setIsTestTonePlaying(playing);
  };

  const effectiveBrightness = Math.max(0, 100 - dimmer.dimLevel);

  return (
    <div className="h-screen w-full bg-[#0B0D0F] text-[#ECEEF0] flex flex-col overflow-hidden">
      {/* Top 3-Zone Header Contract: Brand · Single-line Nav · Quick Dimmer Action */}
      <header className="h-16 xl:h-20 shrink-0 border-b border-white/[0.08] bg-[#0B0D0F]/95 px-5 lg:px-7 flex items-center justify-between space-x-4 lg:space-x-8">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('home')}
          className="font-display text-3xl font-bold tracking-[0.06em] text-[#ECEEF0] whitespace-nowrap shrink-0 cursor-pointer"
        >
          VANGUARD
        </button>

        {/* Zone 2: 5 concise single-line navigation links (landscape car head units) */}
        <nav aria-label="เมนูหลัก" className="hidden md:flex items-center space-x-5 lg:space-x-8">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`relative min-h-[52px] px-1 text-base lg:text-lg font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#ECEEF0]' : 'text-[#A5AEB7] hover:text-[#ECEEF0]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[3px] tac-accent-bg"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action — Night Dimmer Quick Toggle */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleToggleNightQuick}
            className={`min-h-[50px] px-4 lg:px-5 rounded-xl border text-sm lg:text-base font-semibold flex items-center space-x-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              dimmer.dimLevel >= 40
                ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                : 'bg-[#14181B] border-white/15 text-[#ECEEF0] hover:border-white/30'
            }`}
          >
            {dimmer.dimLevel >= 40 ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5 tac-accent-text" />}
            <span className="font-mono tabular-nums">แสง {effectiveBrightness}%</span>
          </button>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="flex-1 min-h-0 overflow-hidden pb-[74px] md:pb-0">
        {activeView === 'home' && (
          <HomeView
            apps={apps}
            dimmer={dimmer}
            audio={audio}
            gps={gps}
            currentTrack={music.currentTrack}
            isMusicPlaying={music.isPlaying}
            trackCount={music.tracks.length}
            onToggleMusicPlay={() => void music.togglePlayPause()}
            onPrevTrack={music.handlePrev}
            onNextTrack={music.handleNext}
            onNavigate={setActiveView}
            onLaunchApp={handleLaunchApp}
            onUpdateDimmer={(patch) => setDimmer((prev) => ({...prev, ...patch}))}
            onUpdateAudio={(patch) => setAudio((prev) => ({...prev, ...patch}))}
            onRequestGps={() => requestGps()}
          />
        )}

        {activeView === 'music' && (
          <MusicPlayerView
            tracks={music.tracks}
            currentTrack={music.currentTrack}
            currentIndex={music.currentIndex}
            isPlaying={music.isPlaying}
            currentTime={music.currentTime}
            duration={music.duration}
            shuffle={music.shuffle}
            repeat={music.repeat}
            isScanning={music.isScanning}
            isNative={nativeCaps.isNative}
            usbMounts={music.usbMounts}
            statusMessage={music.statusMessage}
            onSelectTrack={(idx) => void music.playTrackAtIndex(idx)}
            onTogglePlayPause={() => void music.togglePlayPause()}
            onNext={music.handleNext}
            onPrev={music.handlePrev}
            onSeek={music.seekTo}
            onToggleShuffle={music.toggleShuffle}
            onCycleRepeat={music.cycleRepeat}
            onScanDeviceUsb={() => void music.scanDeviceUsb()}
            onAddFiles={(files, src) => music.addLocalFiles(files, src)}
            onClearTracks={music.clearTracks}
            onNavigate={setActiveView}
          />
        )}

        {activeView === 'map' && (
          <OfflineMapView
            waypoints={waypoints}
            gps={gps}
            onAddWaypoint={(wp) => setWaypoints((prev) => [...prev, wp])}
            onRemoveWaypoint={(id) => setWaypoints((prev) => prev.filter((w) => w.id !== id))}
            onRequestGps={() => requestGps()}
          />
        )}

        {activeView === 'audio' && (
          <AudioDSPView
            audio={audio}
            nativeCaps={nativeCaps}
            isTestTonePlaying={isTestTonePlaying}
            onUpdateAudio={(patch) => setAudio((prev) => ({...prev, ...patch}))}
            onToggleTestTone={handleToggleTestTone}
            onOpenAudioPanel={() => void openAudioEffectPanel()}
          />
        )}

        {activeView === 'dimmer' && (
          <DimmerView
            dimmer={dimmer}
            nativeCaps={nativeCaps}
            overlayEnabled={overlayEnabled}
            onUpdateDimmer={(patch) => setDimmer((prev) => ({...prev, ...patch}))}
            onToggleOverlayEnabled={() => setOverlayEnabled((v) => !v)}
            onRequestOverlayPermission={() => void requestOverlayPermission()}
            onRequestWriteSettingsPermission={() => void requestWriteSettingsPermission()}
          />
        )}

        {activeView === 'apps' && (
          <AppsManagerView
            apps={apps}
            boot={boot}
            nativeCaps={nativeCaps}
            onUpdateApps={setApps}
            onUpdateBoot={(patch) => setBoot((prev) => ({...prev, ...patch}))}
            onPreviewBoot={() => setShowBoot(true)}
            onOpenDefaultLauncher={() => void openDefaultLauncherSettings()}
            onOpenSystemSettings={() => void openSystemSettings()}
            onLaunchInstalledApp={(pkg, label) => {
              void launchInstalledApp(pkg).then((ok) => {
                showToast(ok ? `เปิด ${label}` : `เปิด ${label} ไม่สำเร็จ`);
              });
            }}
            getStorageUsageBytes={getStorageUsageBytes}
            onClearCaches={clearCaches}
            onResetDefaults={resetAllDefaults}
            onExportBackup={exportBackup}
            onImportBackup={importBackup}
          />
        )}

        {activeView === 'youtube' && (
          <YouTubeView
            videos={videos}
            activeVideoId={activeVideoId}
            audioOnlyMode={audioOnlyMode}
            onSelectVideo={(vid) => {
              setActiveVideoId(vid);
              setPipOpen(false);
            }}
            onAddVideo={(v) => setVideos((prev) => [v, ...prev])}
            onRemoveVideo={(id) => setVideos((prev) => prev.filter((v) => v.id !== id))}
            onToggleAudioOnly={() => setAudioOnlyMode((v) => !v)}
            onMinimizeToPip={() => {
              if (!activeVideoId && videos[0]) {
                setActiveVideoId(videos[0].videoId);
              }
              setPipOpen(true);
              setActiveView('home');
            }}
          />
        )}

        {activeView === 'browser' && (
          <BrowserView
            bookmarks={bookmarks}
            onAddBookmark={(bm) => setBookmarks((prev) => [...prev, bm])}
            onRemoveBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
          />
        )}
      </main>

      {/* Bottom Touch Tab Bar for narrow/portrait screens */}
      <nav
        aria-label="แถบนำทางล่าง"
        className="md:hidden fixed bottom-0 left-0 right-0 z-[700] h-[72px] bg-[#0B0D0F]/95 border-t border-white/[0.08] grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`min-h-[56px] flex flex-col items-center justify-center space-y-1 cursor-pointer ${
                active ? 'tac-accent-text' : 'text-[#A5AEB7]'
              }`}
            >
              <Icon className="w-6 h-6" />
              <span className="text-xs font-semibold leading-none whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Persistent Hidden Audio Engine for USB / Local Files Playback Across Views */}
      <audio
        ref={music.audioElRef}
        className="hidden"
        onTimeUpdate={music.onHtmlTimeUpdate}
        onLoadedMetadata={music.onHtmlLoadedMetadata}
        onEnded={music.onHtmlEnded}
      />

      {/* Action Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-5 right-5 z-[880] rounded-lg bg-[#1B2025] border tac-accent-border px-4 py-2.5 text-sm text-[#ECEEF0]"
        >
          {toast}
        </div>
      )}

      {/* Offline Status Notice (only renders when disconnected) */}
      <OfflineIndicator />

      {/* Global Night Dimmer & Stealth Screen Layer */}
      <DimmerOverlay
        dimmer={dimmer}
        gps={gps}
        onWakeStealth={() => setDimmer((prev) => ({...prev, stealthActive: false}))}
      />

      {/* Floating YouTube Mini-Player (PiP) while navigating maps / home / browser */}
      {pipOpen && activeVideoId && activeView !== 'youtube' && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 z-[820] w-[272px] sm:w-[320px] rounded-xl bg-[#14181B] border border-white/15 overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between px-3 py-1.5 bg-[#0B0D0F] border-b border-white/[0.08]">
            <span className="text-[11px] font-medium text-[#ECEEF0] truncate">
              YouTube จอเล็ก
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setPipOpen(false);
                  setActiveView('youtube');
                }}
                aria-label="ขยายจอ YouTube"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#939CA5] hover:text-[#ECEEF0] cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPipOpen(false)}
                aria-label="ปิดจอเล็ก"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#939CA5] hover:text-[#FCA5A5] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="relative aspect-video bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${activeVideoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
              title="YouTube Mini Player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              className={`w-full h-full border-0 ${audioOnlyMode ? 'opacity-10 pointer-events-none' : ''}`}
            />
            {audioOnlyMode && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-[#939CA5]">
                เล่นเฉพาะเสียง
              </div>
            )}
          </div>
        </div>
      )}

      {/* Boot Logo Ignition Splash Screen */}
      {showBoot && (
        <BootSplash
          boot={boot}
          isNvgMode={dimmer.tint === 'nvg'}
          onFinish={() => setShowBoot(false)}
        />
      )}
    </div>
  );
}
