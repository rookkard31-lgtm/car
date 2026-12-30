import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WEB_FALLBACK_CAPABILITIES,
  computeOverlayRgba,
  getNativeCapabilities,
  isNativeAndroid,
  launchInstalledApp,
  listInstalledApps,
  resampleEqBands,
} from './nativeBridge';

test('resamples 10-band EQ into 5-band and clamps out-of-range values', () => {
  const fiveBand = resampleEqBands([12, 6, 0, 0, 0, 0, -6, -6, -12, -12], 5);
  assert.equal(fiveBand.length, 5);
  assert.equal(fiveBand[0], 12);
  assert.equal(fiveBand[4], -12);

  const clamped = resampleEqBands([20, -20], 2);
  assert.deepEqual(clamped, [12, -12]);

  assert.deepEqual(resampleEqBands([], 5), []);
});

test('computes overlay RGBA colors for neutral, warm, nvg, and stealth modes', () => {
  const stealth = computeOverlayRgba(0, 'neutral', 0, true);
  assert.deepEqual(stealth, {a: 244, r: 2, g: 2, b: 3});

  const nvg = computeOverlayRgba(50, 'nvg', 0, false);
  assert.equal(nvg.r, 120);
  assert.ok(nvg.a >= 48);

  const warm = computeOverlayRgba(40, 'warm', 100, false);
  assert.equal(warm.b, 0);
  assert.ok(warm.r > warm.g);

  const clear = computeOverlayRgba(0, 'neutral', 0, false);
  assert.equal(clear.a, 0);
});

test('falls back safely in non-native web environment', async () => {
  assert.equal(isNativeAndroid(), false);
  const caps = await getNativeCapabilities();
  assert.deepEqual(caps, WEB_FALLBACK_CAPABILITIES);
  assert.deepEqual(await listInstalledApps(), []);
  assert.equal(await launchInstalledApp('com.google.android.apps.maps'), false);
});
