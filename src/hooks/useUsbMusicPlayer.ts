import {useCallback, useEffect, useRef, useState} from 'react';
import type {AudioSettings} from '../types/launcher';
import {audioEngine} from '../utils/audioEngine';
import {
  getNextTrackIndex,
  isSupportedAudioFile,
  parseTrackFromPath,
  type MusicTrack,
  type RepeatMode,
} from '../utils/musicLibrary';
import {
  getNativePlaybackState,
  pauseNativeAudio,
  playNativeAudio,
  requestStoragePermission,
  resumeNativeAudio,
  scanNativeDeviceMusic,
  seekNativeAudio,
  setNativeAudioVolume,
  stopNativeAudio,
} from '../utils/nativeBridge';

export function useUsbMusicPlayer(audio: AudioSettings, isNative: boolean) {
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);
  const [usbMounts, setUsbMounts] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const tracksRef = useRef<MusicTrack[]>([]);
  const currentIndexRef = useRef<number>(-1);
  const shuffleRef = useRef<boolean>(false);
  const repeatRef = useRef<RepeatMode>('all');
  const audioSettingsRef = useRef<AudioSettings>(audio);
  const autoAdvancingRef = useRef<boolean>(false);

  tracksRef.current = tracks;
  currentIndexRef.current = currentIndex;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;
  audioSettingsRef.current = audio;

  const currentTrack = currentIndex >= 0 && currentIndex < tracks.length ? tracks[currentIndex] : null;

  const showStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  // Cleanup blob object URLs on unmount
  useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current = [];
      if (isNative) {
        void stopNativeAudio();
      }
    };
  }, [isNative]);

  // Keep HTML5 <audio> and native MediaPlayer volume in sync with master volume
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = Math.max(0, Math.min(1, audio.volume / 100));
    }
    if (isNative) {
      void setNativeAudioVolume(audio.volume);
    }
  }, [audio.volume, isNative]);

  const playTrackAtIndex = useCallback(
    async (index: number, listOverride?: MusicTrack[]) => {
      const list = listOverride ?? tracksRef.current;
      if (index < 0 || index >= list.length) return;
      const track = list[index];
      setCurrentIndex(index);
      setCurrentTime(0);
      setDuration(track.durationSec || 0);
      autoAdvancingRef.current = false;

      if (track.origin === 'native' && isNative) {
        // Pause browser element if any was active
        if (audioElRef.current) {
          audioElRef.current.pause();
        }
        const res = await playNativeAudio(track.url, audioSettingsRef.current.volume);
        if (res.started) {
          setIsPlaying(true);
          if (res.durationSec > 0) setDuration(res.durationSec);
        } else {
          setIsPlaying(false);
          showStatus(`เล่นไฟล์นี้ไม่สำเร็จ: ${track.title}`);
        }
        return;
      }

      // Stop native player when switching to a browser-picked File object
      if (isNative) {
        void stopNativeAudio();
      }
      const el = audioElRef.current;
      if (!el) return;
      try {
        el.src = track.url;
        el.volume = Math.max(0, Math.min(1, audioSettingsRef.current.volume / 100));
        audioEngine.attachAudioElement(el, audioSettingsRef.current);
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        showStatus(`เบราว์เซอร์ไม่สามารถเล่นไฟล์: ${track.title}`);
      }
    },
    [isNative, showStatus],
  );

  const handleNext = useCallback(() => {
    const nextIdx = getNextTrackIndex(
      currentIndexRef.current,
      tracksRef.current.length,
      1,
      shuffleRef.current,
      repeatRef.current,
    );
    if (nextIdx === null) {
      setIsPlaying(false);
      return;
    }
    void playTrackAtIndex(nextIdx);
  }, [playTrackAtIndex]);

  const handlePrev = useCallback(() => {
    // If more than 4 seconds in, restart current song like a real car deck
    if (currentTime > 4 && currentIndexRef.current >= 0) {
      if (currentTrack?.origin === 'native' && isNative) {
        void seekNativeAudio(0);
      } else if (audioElRef.current) {
        audioElRef.current.currentTime = 0;
      }
      setCurrentTime(0);
      return;
    }
    const prevIdx = getNextTrackIndex(
      currentIndexRef.current,
      tracksRef.current.length,
      -1,
      shuffleRef.current,
      repeatRef.current,
    );
    if (prevIdx !== null) {
      void playTrackAtIndex(prevIdx);
    }
  }, [currentTime, currentTrack, isNative, playTrackAtIndex]);

  // Poll native Android MediaPlayer state while a native track is loaded
  useEffect(() => {
    if (!isNative || !currentTrack || currentTrack.origin !== 'native') return;
    const id = window.setInterval(() => {
      void getNativePlaybackState().then((st) => {
        if (!st) return;
        setCurrentTime(st.positionSec);
        if (st.durationSec > 0) setDuration(st.durationSec);
        if (st.isCompleted && !autoAdvancingRef.current) {
          autoAdvancingRef.current = true;
          handleNext();
        } else if (!st.isCompleted) {
          setIsPlaying(st.isPlaying);
        }
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [isNative, currentTrack, handleNext]);

  const togglePlayPause = useCallback(async () => {
    if (!currentTrack) {
      if (tracksRef.current.length > 0) {
        await playTrackAtIndex(0);
      }
      return;
    }

    if (currentTrack.origin === 'native' && isNative) {
      if (isPlaying) {
        await pauseNativeAudio();
        setIsPlaying(false);
      } else {
        const resumed = await resumeNativeAudio();
        if (resumed) {
          setIsPlaying(true);
        } else {
          await playTrackAtIndex(currentIndexRef.current);
        }
      }
      return;
    }

    const el = audioElRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      try {
        audioEngine.attachAudioElement(el, audioSettingsRef.current);
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  }, [currentTrack, isNative, isPlaying, playTrackAtIndex]);

  const seekTo = useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, Math.min(duration || seconds, seconds));
      setCurrentTime(clamped);
      if (currentTrack?.origin === 'native' && isNative) {
        void seekNativeAudio(clamped);
      } else if (audioElRef.current) {
        audioElRef.current.currentTime = clamped;
      }
    },
    [currentTrack, duration, isNative],
  );

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'all' ? 'one' : prev === 'one' ? 'off' : 'all'));
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const scanDeviceUsb = useCallback(async () => {
    if (!isNative) {
      showStatus('บนเว็บให้กด "เลือกโฟลเดอร์ USB" หรือ "เพิ่มไฟล์เพลง" ได้เลย');
      return;
    }
    setIsScanning(true);
    setStatusMessage('กำลังสแกนแฟลชไดรฟ์ USB และไฟล์เพลงในเครื่อง...');
    try {
      const granted = await requestStoragePermission();
      setPermissionGranted(granted);
      const res = await scanNativeDeviceMusic();
      setPermissionGranted(res.permissionGranted || granted);
      setUsbMounts(res.usbMounts);
      const mapped: MusicTrack[] = res.tracks.map((t) => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        album: t.album,
        folder: t.folder || 'USB',
        path: t.path,
        url: t.uri,
        durationSec: t.durationMs > 0 ? Math.round(t.durationMs / 1000) : 0,
        sizeBytes: t.sizeBytes || 0,
        source: t.source,
        origin: 'native',
      }));
      setTracks((prev) => {
        const fileOnly = prev.filter((p) => p.origin === 'file');
        const combined = [...mapped, ...fileOnly];
        return combined;
      });
      if (mapped.length > 0) {
        const usbCount = mapped.filter((m) => m.source === 'usb').length;
        showStatus(
          usbCount > 0
            ? `พบเพลงทั้งหมด ${mapped.length} เพลง (จากแฟลชไดรฟ์ USB ${usbCount} เพลง)`
            : `พบเพลงทั้งหมด ${mapped.length} เพลงในเครื่อง`,
        );
      } else {
        showStatus(
          res.usbMounts.length > 0
            ? 'พบแฟลชไดรฟ์แล้ว แต่ยังไม่มีไฟล์เพลง MP3/FLAC/WAV หรือลองกดเพิ่มไฟล์เอง'
            : 'ยังไม่พบไฟล์เพลง ลองเสียบแฟลชไดรฟ์ USB แล้วกดสแกนอีกครั้ง',
        );
      }
    } catch {
      showStatus('สแกนไม่สำเร็จ ลองกดอนุญาตสิทธิ์พื้นที่จัดเก็บข้อมูล');
    } finally {
      setIsScanning(false);
    }
  }, [isNative, showStatus]);

  const addLocalFiles = useCallback(
    (fileList: FileList | File[], defaultSource: 'usb' | 'internal' = 'usb') => {
      const files = Array.from(fileList).filter((f) => isSupportedAudioFile(f.name) || f.type.startsWith('audio/'));
      if (files.length === 0) {
        showStatus('ไม่พบไฟล์เพลงที่รองรับ (MP3, WAV, FLAC, M4A, AAC, OGG)');
        return;
      }

      const added: MusicTrack[] = files.map((file, idx) => {
        const url = URL.createObjectURL(file);
        objectUrlsRef.current.push(url);
        const relPath =
          'webkitRelativePath' in file && typeof (file as File & {webkitRelativePath?: string}).webkitRelativePath === 'string' && (file as File & {webkitRelativePath?: string}).webkitRelativePath
            ? (file as File & {webkitRelativePath: string}).webkitRelativePath
            : file.name;
        const parsed = parseTrackFromPath(relPath);
        return {
          id: `file-${Date.now()}-${idx}-${file.name}`,
          title: parsed.title,
          artist: parsed.artist,
          album: parsed.folder,
          folder: parsed.folder,
          path: relPath,
          url,
          durationSec: 0,
          sizeBytes: file.size,
          source: parsed.source === 'internal' ? defaultSource : parsed.source,
          origin: 'file',
        };
      });

      added.sort((a, b) => a.title.localeCompare(b.title, 'th'));

      setTracks((prev) => {
        const existingKeys = new Set(prev.map((t) => `${t.path}|${t.sizeBytes}`));
        const uniqueNew = added.filter((t) => !existingKeys.has(`${t.path}|${t.sizeBytes}`));
        const next = [...prev, ...uniqueNew];
        if (currentIndexRef.current === -1 && next.length > 0) {
          window.setTimeout(() => void playTrackAtIndex(0, next), 60);
        }
        return next;
      });
      showStatus(`เพิ่มเพลงเรียบร้อยแล้ว ${added.length} เพลง`);
    },
    [playTrackAtIndex, showStatus],
  );

  const clearTracks = useCallback(() => {
    if (isNative) {
      void stopNativeAudio();
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.removeAttribute('src');
    }
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current = [];
    setTracks([]);
    setCurrentIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    showStatus('ล้างรายการเพลงแล้ว');
  }, [isNative, showStatus]);

  return {
    audioElRef,
    tracks,
    currentIndex,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeat,
    isScanning,
    permissionGranted,
    usbMounts,
    statusMessage,
    playTrackAtIndex,
    togglePlayPause,
    handleNext,
    handlePrev,
    seekTo,
    cycleRepeat,
    toggleShuffle,
    scanDeviceUsb,
    addLocalFiles,
    clearTracks,
    onHtmlTimeUpdate: () => {
      if (audioElRef.current) setCurrentTime(audioElRef.current.currentTime || 0);
    },
    onHtmlLoadedMetadata: () => {
      if (audioElRef.current && Number.isFinite(audioElRef.current.duration)) {
        const dur = audioElRef.current.duration;
        setDuration(dur);
        const idx = currentIndexRef.current;
        if (idx >= 0) {
          setTracks((prev) =>
            prev.map((t, i) => (i === idx ? {...t, durationSec: Math.round(dur)} : t)),
          );
        }
      }
    },
    onHtmlEnded: () => {
      handleNext();
    },
  };
}
