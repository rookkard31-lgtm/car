import {
  Disc3,
  FolderOpen,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Upload,
  Usb,
} from 'lucide-react';
import {useMemo, useRef, useState} from 'react';
import type {ViewId} from '../types/launcher';
import {
  filterTracks,
  formatDuration,
  formatFileSize,
  getSourceLabel,
  getUniqueFolders,
  type AudioSourceType,
  type MusicTrack,
  type RepeatMode,
} from '../utils/musicLibrary';

interface MusicPlayerViewProps {
  tracks: MusicTrack[];
  currentTrack: MusicTrack | null;
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  isScanning: boolean;
  isNative: boolean;
  usbMounts: string[];
  statusMessage: string | null;
  onSelectTrack: (index: number) => void;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onScanDeviceUsb: () => void;
  onAddFiles: (files: FileList, source?: 'usb' | 'internal') => void;
  onClearTracks: () => void;
  onNavigate: (view: ViewId) => void;
}

export function MusicPlayerView({
  tracks,
  currentTrack,
  currentIndex,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeat,
  isScanning,
  isNative,
  usbMounts,
  statusMessage,
  onSelectTrack,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onScanDeviceUsb,
  onAddFiles,
  onClearTracks,
  onNavigate,
}: MusicPlayerViewProps) {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | AudioSourceType>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  const folders = useMemo(() => getUniqueFolders(tracks), [tracks]);
  const usbCount = useMemo(() => tracks.filter((t) => t.source === 'usb').length, [tracks]);

  const filteredTracks = useMemo(
    () => filterTracks(tracks, query, sourceFilter, folderFilter),
    [tracks, query, sourceFilter, folderFilter],
  );

  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;
  const repeatLabel = repeat === 'all' ? 'เล่นซ้ำทั้งหมด' : repeat === 'one' ? 'เล่นซ้ำเพลงเดียว' : 'ไม่ซ้ำ';

  return (
    <div className="h-full max-w-[1440px] mx-auto px-5 py-4 lg:px-7 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto">
      {/* Hidden File & Folder Pickers (USB Flash Drive via Web/Android SAF) */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        accept="audio/*"
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFiles(e.target.files, 'usb');
          }
          e.target.value = '';
        }}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFiles(e.target.files, 'usb');
          }
          e.target.value = '';
        }}
      />

      {/* LEFT DECK: Oversized Car-Friendly Now Playing Controls */}
      <div className="lg:col-span-5 flex flex-col gap-4 min-h-0">
        <div className="bg-[#14181B] border border-white/[0.08] rounded-2xl p-5 xl:p-6 flex flex-col justify-between gap-4 xl:gap-6 flex-1">
          {/* Disc Artwork + Track Identity */}
          <div className="flex flex-col items-center text-center gap-3 xl:gap-5 pt-1">
            <div
              className={`w-28 h-28 xl:w-40 xl:h-40 rounded-full bg-[#0B0D0F] border-2 flex items-center justify-center relative ${
                isPlaying ? 'tac-accent-border' : 'border-white/15'
              }`}
            >
              <Disc3
                className={`w-20 h-20 xl:w-28 xl:h-28 tac-accent-text ${
                  isPlaying ? 'animate-spin' : 'opacity-70'
                }`}
                style={{animationDuration: '6s'}}
                strokeWidth={1.4}
              />
            </div>

            <div className="w-full min-w-0">
              <div className="text-sm text-[#A5AEB7] font-medium truncate">
                {currentTrack
                  ? `${getSourceLabel(currentTrack.source)} · ${currentTrack.folder}`
                  : 'เครื่องเล่นเพลงประจำเครื่อง (USB)'}
              </div>
              <h2 className="mt-1.5 text-2xl xl:text-3xl font-bold text-[#ECEEF0] leading-snug line-clamp-2">
                {currentTrack ? currentTrack.title : 'ยังไม่ได้เลือกเพลง'}
              </h2>
              <p className="mt-1 text-base text-[#A5AEB7] truncate">
                {currentTrack
                  ? currentTrack.artist
                  : 'เสียบแฟลชไดรฟ์ USB แล้วกดสแกน หรือเลือกโฟลเดอร์เพลง'}
              </p>
            </div>
          </div>

          {/* Scrubbable Progress Bar */}
          <div className="space-y-2">
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 100}
              step={1}
              value={duration > 0 ? Math.min(currentTime, duration) : 0}
              disabled={!currentTrack || duration <= 0}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="ตำแหน่งเวลาเพลง"
              className="tac-slider w-full"
            />
            <div className="flex items-center justify-between font-mono text-base text-[#A5AEB7] tabular-nums">
              <span>{formatDuration(currentTime)}</span>
              <span>{duration > 0 ? formatDuration(duration) : '--:--'}</span>
            </div>
          </div>

          {/* Oversized Touch Transport Controls */}
          <div className="grid grid-cols-3 gap-4 items-center">
            <button
              type="button"
              onClick={onPrev}
              disabled={tracks.length === 0}
              aria-label="เพลงก่อนหน้า"
              className="min-h-[70px] rounded-2xl bg-[#1B2025] border border-white/10 text-[#ECEEF0] hover:border-white/25 disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              <SkipBack className="w-8 h-8" />
            </button>

            <button
              type="button"
              onClick={() => void onTogglePlayPause()}
              disabled={tracks.length === 0}
              aria-label={isPlaying ? 'หยุดชั่วคราว' : 'เล่นเพลง'}
              className="min-h-[78px] rounded-2xl tac-accent-bg text-[#0B0D0F] disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-10 h-10 fill-current" />
              ) : (
                <Play className="w-10 h-10 fill-current ml-1" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              disabled={tracks.length === 0}
              aria-label="เพลงถัดไป"
              className="min-h-[70px] rounded-2xl bg-[#1B2025] border border-white/10 text-[#ECEEF0] hover:border-white/25 disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              <SkipForward className="w-8 h-8" />
            </button>
          </div>

          {/* Secondary Mode Toggles */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onToggleShuffle}
              className={`min-h-[52px] px-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                shuffle
                  ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                  : 'bg-[#1B2025] border-white/10 text-[#A5AEB7] hover:text-[#ECEEF0]'
              }`}
            >
              <Shuffle className="w-4 h-4 shrink-0" />
              <span>สุ่ม</span>
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              title={repeatLabel}
              className={`min-h-[52px] px-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                repeat !== 'off'
                  ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                  : 'bg-[#1B2025] border-white/10 text-[#A5AEB7] hover:text-[#ECEEF0]'
              }`}
            >
              <RepeatIcon className="w-4 h-4 shrink-0" />
              <span>{repeat === 'one' ? 'ซ้ำ 1' : repeat === 'all' ? 'วนซ้ำ' : 'ไม่ซ้ำ'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('audio')}
              className="min-h-[52px] px-2.5 rounded-xl bg-[#1B2025] border border-white/10 text-sm font-semibold text-[#ECEEF0] hover:border-white/25 flex items-center justify-center space-x-1.5 whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 tac-accent-text shrink-0" />
              <span>EQ เสียง</span>
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT LIBRARY: USB Flash Drive Scanner + Big Readable Playlist */}
      <div className="lg:col-span-7 flex flex-col gap-4 min-h-0">
        {/* Source Action Toolbar */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => void onScanDeviceUsb()}
              disabled={isScanning}
              className="min-h-[54px] px-3 rounded-xl tac-accent-bg text-[#0B0D0F] text-sm xl:text-base font-bold flex items-center justify-center space-x-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isNative ? 'สแกน USB' : 'วิธีใช้ USB'}</span>
            </button>

            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="min-h-[54px] px-3 rounded-xl bg-[#1B2025] border border-white/15 text-[#ECEEF0] text-sm xl:text-base font-semibold hover:border-white/30 flex items-center justify-center space-x-2 whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 tac-accent-text shrink-0" />
              <span>โฟลเดอร์ USB</span>
            </button>

            <button
              type="button"
              onClick={() => filesInputRef.current?.click()}
              className="min-h-[54px] px-3 rounded-xl bg-[#1B2025] border border-white/15 text-[#ECEEF0] text-sm xl:text-base font-semibold hover:border-white/30 flex items-center justify-center space-x-2 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4 tac-accent-text shrink-0" />
              <span>เพิ่มไฟล์เพลง</span>
            </button>
          </div>

          {statusMessage && (
            <div className="text-sm text-[#ECEEF0] bg-[#0B0D0F] border border-white/10 rounded-xl px-4 py-3">
              {statusMessage}
            </div>
          )}

          {/* Filter Tabs & Search */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-6 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSourceFilter('all')}
                className={`min-h-[48px] px-3 rounded-xl border text-sm font-semibold cursor-pointer ${
                  sourceFilter === 'all'
                    ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                    : 'bg-[#1B2025] border-white/10 text-[#A5AEB7]'
                }`}
              >
                ทั้งหมด ({tracks.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceFilter('usb')}
                className={`min-h-[48px] px-3 rounded-xl border text-sm font-semibold flex items-center justify-center space-x-1.5 cursor-pointer ${
                  sourceFilter === 'usb'
                    ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                    : 'bg-[#1B2025] border-white/10 text-[#A5AEB7]'
                }`}
              >
                <Usb className="w-4 h-4 shrink-0" />
                <span>USB ({usbCount})</span>
              </button>
            </div>

            <div className="sm:col-span-6 flex items-center min-h-[48px] px-3.5 space-x-2.5 rounded-xl bg-[#0B0D0F] border border-white/15 focus-within:border-[#E59A24]">
              <Search className="w-5 h-5 text-[#939CA5] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาเพลง..."
                className="w-full min-w-0 bg-transparent text-base text-[#ECEEF0] placeholder:text-[#7C8690] focus:outline-none"
              />
            </div>
          </div>

          {folders.length > 1 && (
            <div className="flex items-center space-x-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setFolderFilter('all')}
                className={`min-h-[44px] px-4 rounded-xl border text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  folderFilter === 'all'
                    ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                    : 'bg-[#0B0D0F] border-white/10 text-[#A5AEB7]'
                }`}
              >
                ทุกโฟลเดอร์
              </button>
              {folders.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setFolderFilter(folder)}
                  className={`min-h-[44px] px-4 rounded-xl border text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    folderFilter === folder
                      ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                      : 'bg-[#0B0D0F] border-white/10 text-[#A5AEB7]'
                  }`}
                >
                  {folder}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Big Touch-Friendly Song List */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-2xl p-4 flex-1 min-h-[260px] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-2 pb-3 border-b border-white/[0.08]">
            <div className="text-base font-semibold text-[#ECEEF0]">
              รายการเพลง ({filteredTracks.length})
              {usbMounts.length > 0 ? ` · USB เชื่อมต่อ ${usbMounts.length} ไดรฟ์` : ''}
            </div>
            {tracks.length > 0 && (
              <button
                type="button"
                onClick={onClearTracks}
                className="min-h-[42px] px-3 rounded-lg text-sm text-[#A5AEB7] hover:text-[#FCA5A5] flex items-center space-x-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>ล้างรายการ</span>
              </button>
            )}
          </div>

          {filteredTracks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-3">
              <Usb className="w-12 h-12 tac-accent-text opacity-80" />
              <div className="text-xl font-semibold text-[#ECEEF0]">
                {tracks.length === 0 ? 'พร้อมเล่นเพลงจากแฟลชไดรฟ์ USB' : 'ไม่พบเพลงที่ค้นหา'}
              </div>
              <p className="text-base text-[#A5AEB7] max-w-md leading-relaxed">
                {tracks.length === 0
                  ? 'รองรับ MP3, FLAC, WAV, M4A, AAC และ OGG กด "สแกน USB" เมื่อติดตั้งในจอรถ หรือกด "โฟลเดอร์ USB" เพื่อเปิดฟังทันที'
                  : 'ลองล้างคำค้นหาหรือเลือกดูแท็บ "ทั้งหมด"'}
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06] pr-1 mt-1">
              {filteredTracks.map((track) => {
                const realIdx = tracks.findIndex((t) => t.id === track.id);
                const active = realIdx === currentIndex;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onSelectTrack(realIdx)}
                    className={`w-full min-h-[74px] px-4 py-3 text-left flex items-center justify-between space-x-4 rounded-xl transition-colors cursor-pointer ${
                      active
                        ? 'tac-accent-soft-bg'
                        : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center space-x-4 min-w-0 flex-1">
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                          active
                            ? 'tac-accent-bg border-transparent text-[#0B0D0F]'
                            : 'bg-[#1B2025] border-white/10 tac-accent-text'
                        }`}
                      >
                        {active && isPlaying ? (
                          <Pause className="w-6 h-6 fill-current" />
                        ) : (
                          <Play className="w-6 h-6 fill-current ml-0.5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-lg font-semibold truncate ${
                            active ? 'tac-accent-text' : 'text-[#ECEEF0]'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="text-sm text-[#A5AEB7] truncate mt-0.5">
                          {track.artist} · {getSourceLabel(track.source)} · {track.folder}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 font-mono text-sm text-[#A5AEB7] tabular-nums">
                      <div>{track.durationSec > 0 ? formatDuration(track.durationSec) : 'พร้อมเล่น'}</div>
                      {track.sizeBytes > 0 && (
                        <div className="text-xs text-[#7C8690] mt-0.5">{formatFileSize(track.sizeBytes)}</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
