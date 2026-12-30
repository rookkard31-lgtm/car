import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyStorageSource,
  filterTracks,
  formatDuration,
  getNextTrackIndex,
  isSupportedAudioFile,
  parseTrackFromPath,
  type MusicTrack,
} from './musicLibrary';

test('recognizes supported audio extensions cleanly', () => {
  assert.equal(isSupportedAudioFile('song.mp3'), true);
  assert.equal(isSupportedAudioFile('/mnt/udisk/music/01.Track.FLAC'), true);
  assert.equal(isSupportedAudioFile('voice.m4a'), true);
  assert.equal(isSupportedAudioFile('demo.wav'), true);
  assert.equal(isSupportedAudioFile('cover.jpg'), false);
  assert.equal(isSupportedAudioFile('notes.txt'), false);
  assert.equal(isSupportedAudioFile('noext'), false);
});

test('classifies USB flash drives, SD cards, and internal storage accurately', () => {
  assert.equal(classifyStorageSource('/mnt/usb_storage/USB_DISK1/rock/song.mp3'), 'usb');
  assert.equal(classifyStorageSource('/mnt/media_rw/4F91-2A10/Music/track.flac'), 'usb');
  assert.equal(classifyStorageSource('/mnt/udisk/car.mp3'), 'usb');
  assert.equal(classifyStorageSource('/mnt/external_sd/hits/01.mp3'), 'sd');
  assert.equal(classifyStorageSource('/storage/emulated/0/Music/chill.mp3'), 'internal');
});

test('parses clean title, artist, folder, and source from file paths', () => {
  const parsed = parseTrackFromPath('/mnt/usb_storage/RoadTrip/02 - Bodyguard - อกหัก.mp3');
  assert.equal(parsed.source, 'usb');
  assert.equal(parsed.folder, 'RoadTrip');
  assert.equal(parsed.artist, 'Bodyguard');
  assert.equal(parsed.title, 'อกหัก');

  const simple = parseTrackFromPath('05_Night_Drive.flac');
  assert.equal(simple.title, 'Night Drive');
  assert.equal(simple.artist, 'ไม่ระบุศิลปิน');
});

test('formats track durations for short and long mixes', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(3723), '1:02:03');
  assert.equal(formatDuration(-4), '0:00');
});

test('computes next/previous track indices across repeat and shuffle modes', () => {
  assert.equal(getNextTrackIndex(2, 3, 1, false, 'all'), 0);
  assert.equal(getNextTrackIndex(0, 3, -1, false, 'all'), 2);
  assert.equal(getNextTrackIndex(2, 3, 1, false, 'off'), null);
  assert.equal(getNextTrackIndex(1, 3, 1, false, 'one'), 1);
  // Shuffle never picks the same index when total > 1
  const picked = getNextTrackIndex(1, 4, 1, true, 'all', 0);
  assert.equal(picked, 2);
  assert.equal(getNextTrackIndex(0, 0, 1, false, 'all'), null);
});

test('filters tracks by search query, storage source, and folder', () => {
  const tracks: MusicTrack[] = [
    {
      id: '1',
      title: 'แสงสุดท้าย',
      artist: 'Bodyslam',
      album: 'USB',
      folder: 'Rock Thai',
      path: '/mnt/udisk/Rock Thai/01.mp3',
      url: 'file://1',
      durationSec: 250,
      sizeBytes: 5000000,
      source: 'usb',
      origin: 'native',
    },
    {
      id: '2',
      title: 'Lofi Rain',
      artist: 'Chill Club',
      album: 'Internal',
      folder: 'Night',
      path: '/storage/emulated/0/Music/Night/lofi.mp3',
      url: 'file://2',
      durationSec: 180,
      sizeBytes: 3000000,
      source: 'internal',
      origin: 'native',
    },
  ];
  assert.equal(filterTracks(tracks, '', 'usb', 'all').length, 1);
  assert.equal(filterTracks(tracks, 'lofi', 'all', 'all')[0].id, '2');
  assert.equal(filterTracks(tracks, '', 'all', 'Rock Thai')[0].id, '1');
});
