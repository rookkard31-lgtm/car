import {EQ_BANDS} from '../data/defaults';
import type {AudioSettings} from '../types/launcher';

class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private subFilter: BiquadFilterNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private panner: StereoPannerNode | null = null;
  private loudnessLow: BiquadFilterNode | null = null;
  private loudnessHigh: BiquadFilterNode | null = null;
  private toneOscs: OscillatorNode[] = [];
  private mediaElement: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private playingTest = false;

  private ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.panner = this.ctx.createStereoPanner();

    this.subFilter = this.ctx.createBiquadFilter();
    this.subFilter.type = 'lowshelf';
    this.subFilter.frequency.value = 65;

    this.loudnessLow = this.ctx.createBiquadFilter();
    this.loudnessLow.type = 'lowshelf';
    this.loudnessLow.frequency.value = 95;

    this.loudnessHigh = this.ctx.createBiquadFilter();
    this.loudnessHigh.type = 'highshelf';
    this.loudnessHigh.frequency.value = 8500;

    this.eqFilters = EQ_BANDS.map((band, index) => {
      const f = this.ctx!.createBiquadFilter();
      f.type = index === 0 ? 'lowshelf' : index === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = band.freq;
      f.Q.value = 1.4;
      f.gain.value = 0;
      return f;
    });

    // Chain: source -> sub -> loudnessLow -> loudnessHigh -> eq[0..9] -> panner -> master -> dest
    this.subFilter.connect(this.loudnessLow);
    this.loudnessLow.connect(this.loudnessHigh);
    let current: AudioNode = this.loudnessHigh;
    for (const filter of this.eqFilters) {
      current.connect(filter);
      current = filter;
    }
    current.connect(this.panner);
    this.panner.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    return this.ctx;
  }

  public applySettings(settings: AudioSettings) {
    if (!this.ctx || !this.masterGain || !this.panner || !this.subFilter || !this.loudnessLow || !this.loudnessHigh) {
      return;
    }
    const now = this.ctx.currentTime;
    // gentle headroom attenuation (-6dB) to avoid clipping when EQ bands boosted
    const linearVol = (settings.volume / 100) * 0.55;
    this.masterGain.gain.setTargetAtTime(linearVol, now, 0.03);
    this.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, settings.balance)), now, 0.03);
    this.subFilter.gain.setTargetAtTime(settings.subwoofer, now, 0.04);

    const loudGain = settings.loudness ? 3.5 : 0;
    this.loudnessLow.gain.setTargetAtTime(loudGain, now, 0.04);
    this.loudnessHigh.gain.setTargetAtTime(settings.loudness ? 2.2 : 0, now, 0.04);

    settings.bands.forEach((gain, i) => {
      const f = this.eqFilters[i];
      if (f) f.gain.setTargetAtTime(gain, now, 0.04);
    });
  }

  public toggleTestTone(settings: AudioSettings): boolean {
    if (this.playingTest) {
      this.stopTestTone();
      return false;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.subFilter) return false;
    this.applySettings(settings);

    // Warm low-volume harmonic chord for hearing EQ, balance, and subwoofer changes immediately
    const freqs = [65.41, 130.81, 196.0, 261.63, 392.0, 523.25];
    this.toneOscs = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      g.gain.value = idx === 0 ? 0.14 : 0.045;
      osc.connect(g);
      g.connect(this.subFilter!);
      osc.start();
      return osc;
    });
    this.playingTest = true;
    return true;
  }

  public stopTestTone() {
    for (const osc of this.toneOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore stopped oscillator
      }
    }
    this.toneOscs = [];
    this.playingTest = false;
  }

  public attachAudioElement(el: HTMLAudioElement, settings: AudioSettings) {
    const ctx = this.ensureContext();
    if (!ctx || !this.subFilter) return;
    if (this.mediaElement === el) {
      this.applySettings(settings);
      return;
    }
    if (this.mediaSource) {
      try {
        this.mediaSource.disconnect();
      } catch {
        // ignore
      }
    }
    this.mediaElement = el;
    this.mediaSource = ctx.createMediaElementSource(el);
    this.mediaSource.connect(this.subFilter);
    this.applySettings(settings);
  }

  public isTestTonePlaying() {
    return this.playingTest;
  }
}

export const audioEngine = new TacticalAudioEngine();
