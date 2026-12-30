export type AudioSourceType = 'usb' | 'sd' | 'internal';
export type RepeatMode = 'all' | 'one' | 'off';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  folder: string;
  path: string;
  url: string;
  durationSec: number;
  sizeBytes: number;
  source: AudioSourceType;
  origin: 'native' | 'file';
}

const SUPPORTED_EXTENSIONS = new Set([
  'mp3',
  'wav',
  'flac',
  'm4a',
  'aac',
  'ogg',
  'opus',
  'wma',
  'webm',
]);

export function isSupportedAudioFile(filename: string): boolean {
  const clean = filename.trim().split('?')[0].split('#')[0];
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx === -1 || dotIdx === clean.length - 1) return false;
  const ext = clean.slice(dotIdx + 1).toLowerCase();
  return SUPPORTED_EXTENSIONS.has(ext);
}

export function classifyStorageSource(filePath: string): AudioSourceType {
  const lower = filePath.toLowerCase().replace(/\\/g, '/');
  if (
    lower.includes('usb') ||
    lower.includes('udisk') ||
    lower.includes('otg') ||
    lower.includes('/mnt/media_rw/') ||
    lower.includes('flash')
  ) {
    return 'usb';
  }
  if (
    lower.includes('external_sd') ||
    lower.includes('sdcard1') ||
    lower.includes('extsd') ||
    lower.includes('sd_card') ||
    /\/storage\/[0-9a-f]{4}-[0-9a-f]{4}\//i.test(lower)
  ) {
    return 'sd';
  }
  return 'internal';
}

export function parseTrackFromPath(rawPath: string): {
  title: string;
  artist: string;
  folder: string;
  source: AudioSourceType;
} {
  const normalized = rawPath.replace(/\\/g, '/').trim();
  const segments = normalized.split('/').filter(Boolean);
  const fileName = segments.length > 0 ? segments[segments.length - 1] : normalized;
  const folder = segments.length >= 2 ? segments[segments.length - 2] : 'คลังเพลง USB';

  // Strip extension
  const dotIdx = fileName.lastIndexOf('.');
  const base = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;

  // Strip leading track numbers like "01. ", "02 - ", "05_" before converting underscores to spaces
  const cleaned = base
    .replace(/^\d{1,3}\s*[.\-_]\s*/, '')
    .replace(/_/g, ' ')
    .trim();

  let artist = 'ไม่ระบุศิลปิน';
  let title = cleaned || base || 'เพลงไม่มีชื่อ';

  // Split "Artist - Title" when clearly formatted
  const dashParts = cleaned.split(/\s+[-–—]\s+/);
  if (dashParts.length >= 2 && dashParts[0].trim() && dashParts.slice(1).join(' - ').trim()) {
    artist = dashParts[0].trim();
    title = dashParts.slice(1).join(' - ').trim();
  }

  return {
    title,
    artist,
    folder,
    source: classifyStorageSource(normalized),
  };
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getSourceLabel(source: AudioSourceType): string {
  if (source === 'usb') return 'แฟลชไดรฟ์ USB';
  if (source === 'sd') return 'การ์ด SD';
  return 'ในเครื่อง';
}

export function getNextTrackIndex(
  currentIndex: number,
  total: number,
  direction: 1 | -1,
  shuffle: boolean,
  repeat: RepeatMode,
  randomValue = Math.random(),
): number | null {
  if (total <= 0) return null;
  if (total === 1) {
    return repeat === 'off' && direction === 1 ? null : 0;
  }
  if (currentIndex < 0 || currentIndex >= total) {
    return 0;
  }
  if (repeat === 'one' && direction === 1) {
    return currentIndex;
  }
  if (shuffle) {
    const safeRand = Math.max(0, Math.min(0.999999, randomValue));
    const offset = 1 + Math.floor(safeRand * (total - 1));
    return (currentIndex + offset) % total;
  }
  const candidate = currentIndex + direction;
  if (candidate >= 0 && candidate < total) return candidate;
  if (repeat === 'all') {
    return direction === 1 ? 0 : total - 1;
  }
  return direction === -1 ? 0 : null;
}

export function filterTracks(
  tracks: MusicTrack[],
  query: string,
  sourceFilter: 'all' | AudioSourceType,
  folderFilter: string,
): MusicTrack[] {
  const q = query.trim().toLowerCase();
  return tracks.filter((track) => {
    if (sourceFilter !== 'all' && track.source !== sourceFilter) return false;
    if (folderFilter !== 'all' && track.folder !== folderFilter) return false;
    if (!q) return true;
    return (
      track.title.toLowerCase().includes(q) ||
      track.artist.toLowerCase().includes(q) ||
      track.folder.toLowerCase().includes(q) ||
      track.album.toLowerCase().includes(q)
    );
  });
}

export function getUniqueFolders(tracks: MusicTrack[]): string[] {
  const set = new Set<string>();
  for (const t of tracks) {
    if (t.folder) set.add(t.folder);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'));
}
