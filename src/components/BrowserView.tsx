import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ExternalLink,
  Globe,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {useState} from 'react';
import type {BrowserBookmark} from '../types/launcher';

function normalizeUrlOrSearch(raw: string): {url: string; canEmbed: boolean} {
  const value = raw.trim();
  if (!value) return {url: 'https://th.wikipedia.org', canEmbed: true};
  const looksLikeUrl =
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    /^[a-zA-Z0-9-]+\.[a-zA-Z]{2,}/.test(value);
  if (looksLikeUrl) {
    const full = value.startsWith('http') ? value : `https://${value}`;
    const blockedHosts = ['google.com', 'youtube.com', 'facebook.com', 'instagram.com', 'x.com', 'tmd.go.th'];
    const blocked = blockedHosts.some((h) => full.toLowerCase().includes(h));
    return {url: full, canEmbed: !blocked};
  }
  return {
    url: `https://www.google.com/search?q=${encodeURIComponent(value)}`,
    canEmbed: false,
  };
}

interface BrowserViewProps {
  bookmarks: BrowserBookmark[];
  onAddBookmark: (bm: BrowserBookmark) => void;
  onRemoveBookmark: (id: string) => void;
}

export function BrowserView({
  bookmarks,
  onAddBookmark,
  onRemoveBookmark,
}: BrowserViewProps) {
  const initial = bookmarks[1]?.url ?? 'https://th.wikipedia.org';
  const [history, setHistory] = useState<string[]>([initial]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [inputUrl, setInputUrl] = useState(initial);
  const [reloadKey, setReloadKey] = useState(0);
  const [newTitle, setNewTitle] = useState('');
  const [showAddBm, setShowAddBm] = useState(false);

  const currentUrl = history[historyIdx] ?? initial;
  const knownBookmark = bookmarks.find((b) => b.url === currentUrl);
  const allowEmbed =
    knownBookmark?.canEmbed !== undefined
      ? knownBookmark.canEmbed
      : normalizeUrlOrSearch(currentUrl).canEmbed;

  const navigate = (raw: string) => {
    const {url} = normalizeUrlOrSearch(raw);
    const nextHistory = history.slice(0, historyIdx + 1);
    nextHistory.push(url);
    setHistory(nextHistory);
    setHistoryIdx(nextHistory.length - 1);
    setInputUrl(url);
    setReloadKey((k) => k + 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(inputUrl);
  };

  const handleBack = () => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    setInputUrl(history[nextIdx]);
  };

  const handleForward = () => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setInputUrl(history[nextIdx]);
  };

  const handleSaveBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    const {url, canEmbed} = normalizeUrlOrSearch(inputUrl);
    if (!newTitle.trim()) return;
    onAddBookmark({
      id: `bm-${Date.now()}`,
      title: newTitle.trim(),
      url,
      canEmbed,
    });
    setNewTitle('');
    setShowAddBm(false);
  };

  return (
    <div className="h-full max-w-[1440px] mx-auto px-4 py-4 lg:px-6 lg:py-5 flex flex-col gap-3.5 overflow-hidden">
      {/* Navigation Toolbar */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#14181B] border border-white/[0.08] rounded-xl p-2.5 flex flex-wrap items-center gap-2 shrink-0"
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleBack}
            disabled={historyIdx <= 0}
            aria-label="ย้อนกลับ"
            className="min-h-[42px] min-w-[42px] rounded-lg bg-[#1B2025] border border-white/[0.08] flex items-center justify-center text-[#ECEEF0] disabled:opacity-35 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleForward}
            disabled={historyIdx >= history.length - 1}
            aria-label="ไปข้างหน้า"
            className="min-h-[42px] min-w-[42px] rounded-lg bg-[#1B2025] border border-white/[0.08] flex items-center justify-center text-[#ECEEF0] disabled:opacity-35 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            aria-label="โหลดใหม่"
            className="min-h-[42px] min-w-[42px] rounded-lg bg-[#1B2025] border border-white/[0.08] flex items-center justify-center text-[#ECEEF0] hover:border-white/25 cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
          placeholder="พิมพ์ URL เว็บไซต์ หรือคำค้นหา..."
          className="flex-1 min-w-[180px] min-h-[42px] px-3.5 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
        />

        <button
          type="submit"
          className="min-h-[42px] px-4 rounded-lg tac-accent-bg text-[#0B0D0F] text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          ไป
        </button>

        <button
          type="button"
          onClick={() => setShowAddBm((v) => !v)}
          aria-label="บันทึกบุ๊กมาร์ก"
          className="min-h-[42px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Bookmark className="w-3.5 h-3.5 tac-accent-text" />
          บันทึก
        </button>

        <button
          type="button"
          onClick={() => window.open(currentUrl, '_blank', 'noopener,noreferrer')}
          className="min-h-[42px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          เปิดเต็มจอ
        </button>
      </form>

      {/* Quick Save Bookmark Strip */}
      {showAddBm && (
        <form
          onSubmit={handleSaveBookmark}
          className="bg-[#14181B] border tac-accent-border rounded-xl p-3 flex flex-wrap items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="ตั้งชื่อบุ๊กมาร์ก เช่น ข่าวจราจร, เว็บฟังวิทยุ"
            className="flex-1 min-w-[180px] min-h-[40px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-xs text-[#ECEEF0] focus:outline-none focus:border-[#E59A24]"
            required
          />
          <button
            type="submit"
            className="min-h-[40px] px-4 rounded-lg tac-accent-bg text-[#0B0D0F] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            เพิ่มรายการโปรด
          </button>
        </form>
      )}

      {/* Bookmarks Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
        {bookmarks.map((bm) => {
          const active = currentUrl === bm.url;
          return (
            <div
              key={bm.id}
              className={`flex items-center rounded-lg border shrink-0 overflow-hidden ${
                active
                  ? 'tac-accent-soft-bg tac-accent-border'
                  : 'bg-[#14181B] border-white/[0.08]'
              }`}
            >
              <button
                type="button"
                onClick={() => navigate(bm.url)}
                className={`min-h-[38px] px-3 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  active ? 'tac-accent-text' : 'text-[#ECEEF0] hover:text-white'
                }`}
              >
                {bm.title}
              </button>
              <button
                type="button"
                onClick={() => onRemoveBookmark(bm.id)}
                aria-label={`ลบบุ๊กมาร์ก ${bm.title}`}
                className="min-h-[38px] w-8 flex items-center justify-center text-[#66707A] hover:text-[#FCA5A5] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Browser Viewport */}
      <div className="flex-1 min-h-[260px] rounded-xl bg-[#0F1316] border border-white/[0.08] overflow-hidden relative flex flex-col">
        {allowEmbed ? (
          <iframe
            key={`${currentUrl}-${reloadKey}`}
            src={currentUrl}
            title="Vanguard Browser"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            className="w-full h-full border-0 bg-white"
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10 gap-4">
            <div className="w-14 h-14 rounded-xl bg-[#1B2025] border border-white/10 flex items-center justify-center">
              <Globe className="w-7 h-7 tac-accent-text" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="text-base font-semibold text-[#ECEEF0]">
                เว็บไซต์นี้ไม่อนุญาตให้แสดงซ้อนในกรอบ
              </h3>
              <p className="text-xs text-[#939CA5] leading-relaxed font-mono break-all">
                {currentUrl}
              </p>
              <p className="text-xs text-[#939CA5] pt-1">
                กดปุ่มด้านล่างเพื่อเปิดในเบราว์เซอร์หลักของจอแอนดรอยได้ทันที
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.open(currentUrl, '_blank', 'noopener,noreferrer')}
              className="min-h-[48px] px-6 rounded-lg tac-accent-bg text-[#0B0D0F] text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              เปิดเว็บไซต์นี้เต็มจอ
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
