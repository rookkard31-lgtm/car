import {
  AlertTriangle,
  ExternalLink,
  Headphones,
  Minimize2,
  Play,
  Plus,
  Search,
  Trash2,
  Tv,
} from 'lucide-react';
import {useState} from 'react';
import type {SavedVideo} from '../types/launcher';

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace('/', '').slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    const v = url.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const match = url.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
  } catch {
    return null;
  }
  return null;
}

interface YouTubeViewProps {
  videos: SavedVideo[];
  activeVideoId: string | null;
  audioOnlyMode: boolean;
  onSelectVideo: (videoId: string) => void;
  onAddVideo: (video: SavedVideo) => void;
  onRemoveVideo: (id: string) => void;
  onToggleAudioOnly: () => void;
  onMinimizeToPip: () => void;
}

export function YouTubeView({
  videos,
  activeVideoId,
  audioOnlyMode,
  onSelectVideo,
  onAddVideo,
  onRemoveVideo,
  onToggleAudioOnly,
  onMinimizeToPip,
}: YouTubeViewProps) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentVideo =
    videos.find((v) => v.videoId === activeVideoId) ?? videos[0] ?? null;
  const playingId = activeVideoId ?? currentVideo?.videoId ?? null;

  const handlePlayInput = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(urlInput);
    if (!id) {
      setErrorMsg('ไม่พบรหัสวิดีโอ กรุณาวางลิงก์ YouTube หรือรหัส 11 ตัว');
      return;
    }
    setErrorMsg(null);
    onSelectVideo(id);
    if (titleInput.trim()) {
      onAddVideo({
        id: `vid-${Date.now()}`,
        videoId: id,
        title: titleInput.trim(),
        category: 'บันทึกไว้',
      });
    }
    setUrlInput('');
    setTitleInput('');
  };

  const handleSaveCurrent = () => {
    if (!playingId) return;
    if (videos.some((v) => v.videoId === playingId)) return;
    onAddVideo({
      id: `vid-${Date.now()}`,
      videoId: playingId,
      title: `วิดีโอ (${playingId})`,
      category: 'บันทึกไว้',
    });
  };

  const handleSearchYouTube = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    const url = `https://m.youtube.com/results?search_query=${encodeURIComponent(searchTerm.trim())}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openNativeApp = () => {
    window.location.href = playingId
      ? `vnd.youtube://${playingId}`
      : 'intent://launch#Intent;package=com.google.android.youtube;end';
  };

  return (
    <div className="h-full max-w-[1440px] mx-auto px-4 py-4 lg:px-6 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto lg:overflow-hidden">
      {/* LEFT: Main In-Motion Player Canvas */}
      <div className="lg:col-span-8 flex flex-col gap-4 min-h-0">
        {/* Video Frame */}
        <div className="relative w-full aspect-video lg:aspect-auto lg:flex-1 min-h-[240px] rounded-xl bg-[#050607] border border-white/[0.08] overflow-hidden flex items-center justify-center">
          {playingId ? (
            <>
              <iframe
                key={playingId}
                src={`https://www.youtube-nocookie.com/embed/${playingId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
                title={currentVideo?.title ?? 'YouTube Player'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                className={`w-full h-full border-0 transition-opacity duration-200 ${
                  audioOnlyMode ? 'opacity-10 pointer-events-none' : 'opacity-100'
                }`}
              />
              {audioOnlyMode && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#080A0C]/90 text-center px-6">
                  <Headphones className="w-10 h-10 tac-accent-text mb-3" />
                  <div className="text-base font-semibold text-[#ECEEF0]">โหมดฟังเสียงอย่างเดียว (ลดแสงขณะขับรถ)</div>
                  <div className="text-xs text-[#939CA5] mt-1">{currentVideo?.title ?? playingId}</div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center text-[#66707A] p-6">
              <Play className="w-10 h-10 mx-auto mb-2 opacity-60" />
              <p className="text-sm">วางลิงก์ YouTube หรือเลือกรายการด้านขวาเพื่อเริ่มเล่น</p>
            </div>
          )}
        </div>

        {/* Player Controls Bar */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-[#ECEEF0] truncate">
              {currentVideo?.title ?? (playingId ? `วิดีโอ ${playingId}` : 'ยังไม่ได้เลือกวิดีโอ')}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#939CA5] mt-0.5">
              <AlertTriangle className="w-3.5 h-3.5 tac-accent-text shrink-0" />
              <span className="truncate">โปรดใช้ความระมัดระวังหรือให้ผู้โดยสารควบคุมหน้าจอขณะขับรถ</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleAudioOnly}
              className={`min-h-[42px] px-3.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                audioOnlyMode
                  ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                  : 'bg-[#1B2025] border-white/10 text-[#ECEEF0] hover:border-white/25'
              }`}
            >
              {audioOnlyMode ? <Tv className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
              {audioOnlyMode ? 'แสดงภาพ' : 'ฟังแต่เสียง'}
            </button>

            <button
              type="button"
              onClick={onMinimizeToPip}
              disabled={!playingId}
              className="min-h-[42px] px-3.5 rounded-lg tac-accent-bg text-[#0B0D0F] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              ย่อเป็นจอเล็ก
            </button>

            <button
              type="button"
              onClick={openNativeApp}
              className="min-h-[42px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              แอป YouTube
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT: Paste URL + Search + Favorites Playlist */}
      <div className="lg:col-span-4 flex flex-col gap-4 min-h-0 overflow-y-auto">
        <form onSubmit={handlePlayInput} className="bg-[#14181B] border border-white/[0.08] rounded-xl p-4 space-y-2.5">
          <div className="text-sm font-semibold text-[#ECEEF0]">เปิดวิดีโอจากลิงก์ YouTube</div>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="วางลิงก์ https://youtu.be/... หรือรหัส 11 ตัว"
            className="w-full min-h-[42px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-xs font-mono text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
          />
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="ตั้งชื่อเพื่อบันทึกไว้ (ไม่บังคับ)"
            className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-xs text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
          />
          {errorMsg && <p className="text-xs text-[#FCA5A5]">{errorMsg}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="submit"
              className="min-h-[42px] rounded-lg tac-accent-bg text-[#0B0D0F] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              เล่นทันที
            </button>
            <button
              type="button"
              onClick={handleSaveCurrent}
              disabled={!playingId || videos.some((v) => v.videoId === playingId)}
              className="min-h-[42px] rounded-lg bg-[#1B2025] border border-white/10 text-[#ECEEF0] text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              บันทึกรายการ
            </button>
          </div>
        </form>

        <form onSubmit={handleSearchYouTube} className="bg-[#14181B] border border-white/[0.08] rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-medium text-[#939CA5]">ค้นหาคลิปใหม่บน YouTube</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="พิมพ์ชื่อเพลง พอดแคสต์ หรือรายการ"
              className="flex-1 min-h-[42px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-xs text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
            />
            <button
              type="submit"
              aria-label="ค้นหาบน YouTube"
              className="min-h-[42px] min-w-[44px] rounded-lg bg-[#1B2025] border border-white/10 flex items-center justify-center tac-accent-text hover:border-white/25 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </form>

        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-4 flex-1 flex flex-col gap-2">
          <div className="text-sm font-semibold text-[#ECEEF0]">รายการโปรดในเครื่อง</div>
          <div className="divide-y divide-white/[0.06] overflow-y-auto">
            {videos.map((vid) => {
              const active = playingId === vid.videoId;
              return (
                <div
                  key={vid.id}
                  className={`flex items-center justify-between gap-2 py-2.5 px-2 rounded-lg transition-colors ${
                    active ? 'bg-white/[0.05]' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectVideo(vid.videoId)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div className={`text-sm font-medium truncate ${active ? 'tac-accent-text' : 'text-[#ECEEF0]'}`}>
                      {vid.title}
                    </div>
                    <div className="text-[11px] text-[#66707A] font-mono">
                      {vid.category} · {vid.videoId}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveVideo(vid.id)}
                    aria-label={`ลบ ${vid.title}`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#66707A] hover:text-[#FCA5A5] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
