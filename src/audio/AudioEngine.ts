import type { AccentType } from "./meter";
import { loadDrumKit, type DrumSample } from "./drumSamples";
import { getAudioContext, holdOutput, outputDelay, releaseOutput, resumeAudio } from "./audioOutput";

// Central Web Audio engine for Abele Drums Coach. Drum voices play REAL recorded
// samples (src/audio/drumSamples.ts — an acoustic kit, CC0). The procedural
// synthesis below each voice is only a fallback for the moment before the
// samples have decoded (or if they can't load); metronome clicks stay synthetic
// on purpose so the click never sounds like a drum.

const CLICK_FREQUENCIES: Record<AccentType, number> = {
  PRIMARY: 1760, // A6 - High piercing tone for Beat 1
  SECONDARY: 1174, // D6 - Medium tone for secondary downbeats
  SOFT: 880, // A5 - Soft tone for offbeats / subdivisions
};

const CLICK_WAVEFORMS: Record<AccentType, OscillatorType> = {
  PRIMARY: "sine",
  SECONDARY: "sine",
  SOFT: "triangle",
};

const CLICK_PEAK_GAIN: Record<AccentType, number> = {
  PRIMARY: 1.0,
  SECONDARY: 0.7,
  SOFT: 0.4,
};

const CLICK_DURATION: Record<AccentType, number> = {
  PRIMARY: 0.04,
  SECONDARY: 0.035,
  SOFT: 0.025,
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.85;
  private kit: Map<DrumSample, AudioBuffer> | null = null;
  private kitLoading: Promise<void> | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      // One shared context for the whole app (see audioOutput.ts); each engine
      // keeps its own volume via its own master gain.
      this.ctx = getAudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.initNoiseBuffer(this.ctx);
      void this.loadKit();
    }
    return this.ctx;
  }

  /** Loads the recorded kit into this context. Safe to call repeatedly; resolves when ready. */
  loadKit(): Promise<void> {
    const ctx = this.ensureContext();
    if (!this.kitLoading) {
      this.kitLoading = loadDrumKit(ctx).then((kit) => {
        if (this.ctx === ctx) this.kit = kit;
      });
    }
    return this.kitLoading;
  }

  /** True once the recorded samples are available (otherwise drums use the synthesized fallback). */
  get hasRecordedKit(): boolean {
    return !!this.kit && this.kit.size > 0;
  }

  /** Plays a recorded hit if loaded. Returns false so the caller can fall back to synthesis. */
  private playSample(name: DrumSample, time: number, gainLevel: number, rate = 1): boolean {
    const buffer = this.kit?.get(name);
    if (!buffer || !this.ctx || !this.masterGain) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0, gainLevel);
    src.connect(gain);
    gain.connect(this.masterGain);
    src.start(Math.max(time, this.ctx.currentTime));
    return true;
  }

  /**
   * Chooses the recorded snare layer for a loudness 0..1: soft strokes use the
   * ghost-note recording, medium the normal hit, hard the accent — the way a
   * real snare changes tone, not just volume, with stroke height.
   */
  private playSnareSample(time: number, level: number, accent = false): boolean {
    if (accent || level >= 0.88) return this.playSample("snare-accent", time, Math.min(1, level + 0.1));
    if (level < 0.45) return this.playSample("snare-ghost", time, 1.4 * (level / 0.45));
    return this.playSample("snare", time, 1.9 * level);
  }

  private initNoiseBuffer(ctx: AudioContext): void {
    const bufferSize = ctx.sampleRate * 2.0; // 2.0 seconds of white noise
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  get currentTime(): number {
    return this.ensureContext().currentTime;
  }

  /** The shared AudioContext — used by the Timing Coach so mic input and clicks share one clock. */
  get context(): AudioContext {
    return this.ensureContext();
  }

  /** Gets audio running from a tap — including after Bluetooth connects (iOS "interrupted" state). */
  async resume(): Promise<void> {
    this.ensureContext();
    await resumeAudio();
  }

  private holding = false;

  /**
   * Call when playback starts: keeps Bluetooth outputs awake and the screen on.
   * Returns extra seconds to wait before the first note when the output was asleep.
   */
  holdOutput(): number {
    if (this.holding) return 0;
    this.holding = true;
    return holdOutput();
  }

  /** Call when playback stops. */
  releaseOutput(): void {
    if (!this.holding) return;
    this.holding = false;
    releaseOutput();
  }

  /** Seconds between scheduling a sound and hearing it — big on Bluetooth. Used to sync visuals. */
  get outputDelay(): number {
    return outputDelay();
  }

  setVolume(percent: number): void {
    this.volume = Math.max(0, Math.min(100, percent)) / 100;
    if (this.masterGain) this.masterGain.gain.value = this.volume;
  }

  // =========================================================================
  // METRONOME CLICKS
  // =========================================================================
  playClick(time: number, type: AccentType = "SOFT"): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = CLICK_WAVEFORMS[type];
    osc.frequency.setValueAtTime(CLICK_FREQUENCIES[type], time);

    const peak = CLICK_PEAK_GAIN[type];
    const duration = CLICK_DURATION[type];

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }

  // =========================================================================
  // BASS DRUM / KICK
  // =========================================================================
  playKick(time: number, gainLevel = 0.95): void {
    const ctx = this.ensureContext();
    if (this.playSample("kick", time, gainLevel)) return;
    if (!this.masterGain) return;

    // Pitch sweep: punchy 140 Hz down to sub 45 Hz
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.07);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(gainLevel, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.19);
  }

  // =========================================================================
  // SNARE & RUDIMENT VOICES
  // =========================================================================
  playSnare(time: number, gainLevel = 0.85, accent = false): void {
    this.ensureContext();
    if (this.playSnareSample(time, gainLevel, accent)) return;
    this.synthesizeSnare(
      time,
      accent ? 1.0 : gainLevel,
      accent ? 0.14 : 0.08,
      accent ? 230 : 185,
      accent ? 1800 : 1200
    );
  }

  playSnareTap(time: number, _hand: "R" | "L" = "R"): void {
    this.ensureContext();
    if (this.playSnareSample(time, 0.6)) return;
    this.synthesizeSnare(time, 0.55, 0.08, 185, 1200);
  }

  playAccentStroke(time: number, _hand: "R" | "L" = "R"): void {
    this.ensureContext();
    if (this.playSnareSample(time, 1, true)) return;
    this.synthesizeSnare(time, 1.0, 0.14, 230, 1800);
  }

  playGraceNote(time: number, _hand: "R" | "L" = "R"): void {
    this.ensureContext();
    if (this.playSnareSample(time, 0.3)) return;
    this.synthesizeSnare(time, 0.25, 0.04, 160, 1000);
  }

  playSnareDiddle(time: number, _hand: "R" | "L" = "R"): void {
    this.ensureContext();
    if (this.playSnareSample(time, 0.5)) return;
    this.synthesizeSnare(time, 0.42, 0.05, 175, 1100);
  }

  private synthesizeSnare(time: number, gainLevel: number, decaySec: number, toneHz: number, filterHz: number): void {
    const ctx = this.ensureContext();
    if (!this.masterGain || !this.noiseBuffer) return;

    // 1. Tonal membrane body (shell fundamental)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(toneHz, time);
    osc.frequency.exponentialRampToValueAtTime(80, time + decaySec);

    oscGain.gain.setValueAtTime(0, time);
    oscGain.gain.linearRampToValueAtTime(gainLevel * 0.65, time + 0.001);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + decaySec + 0.01);

    // 2. Snare bottom wires (filtered noise snap)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = filterHz;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0, time);
    noiseGain.gain.linearRampToValueAtTime(gainLevel * 0.6, time + 0.001);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + decaySec + 0.01);
  }

  // =========================================================================
  // RIMSHOT / CROSS-STICK
  // =========================================================================
  /** Cross-stick (rim click). */
  playRim(time: number, gainLevel = 0.8): void {
    const ctx = this.ensureContext();
    if (this.playSample("cross-stick", time, gainLevel)) return;
    if (!this.masterGain) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(820, time);
    osc.frequency.exponentialRampToValueAtTime(400, time + 0.025);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(gainLevel, time + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.04);
  }

  // =========================================================================
  // HI-HATS (CLOSED & OPEN)
  // =========================================================================
  playClosedHiHat(time: number, gainLevel = 0.45): void {
    this.ensureContext();
    if (this.playSample("hihat-closed", time, Math.min(1, gainLevel * 1.4))) return;
    this.synthesizeCymbalNoise(time, gainLevel, 0.04, 7500);
  }

  playOpenHiHat(time: number, gainLevel = 0.55): void {
    this.ensureContext();
    if (this.playSample("hihat-open", time, Math.min(1, gainLevel * 1.2))) return;
    this.synthesizeCymbalNoise(time, gainLevel, 0.28, 6500);
  }

  /** The "chick" of the hi-hat played with the foot pedal. */
  playHiHatPedal(time: number, gainLevel = 0.6): void {
    this.ensureContext();
    if (this.playSample("hihat-pedal", time, gainLevel)) return;
    this.synthesizeCymbalNoise(time, gainLevel * 0.6, 0.03, 8000);
  }

  playHiHat(time: number, open = false, gainLevel = 0.45): void {
    if (open) {
      this.playOpenHiHat(time, gainLevel);
    } else {
      this.playClosedHiHat(time, gainLevel);
    }
  }

  // =========================================================================
  // CYMBALS: CRASH & RIDE
  // =========================================================================
  playCrash(time: number, gainLevel = 0.7): void {
    this.ensureContext();
    if (this.playSample("crash", time, Math.min(1, gainLevel * 1.15))) return;
    this.synthesizeCymbalNoise(time, gainLevel, 0.85, 4500);
  }

  /** The bell of the ride (the dome in the middle) — bright, cutting, used for bell patterns. */
  playRideBell(time: number, gainLevel = 0.6): void {
    this.ensureContext();
    if (this.playSample("ride-bell", time, Math.min(1, gainLevel * 1.1))) return;
    this.playRide(time, gainLevel);
  }

  playRide(time: number, gainLevel = 0.5): void {
    const ctx = this.ensureContext();
    if (this.playSample("ride", time, Math.min(1, gainLevel * 1.3))) return;
    if (!this.masterGain) return;

    // Metallic ping oscillator (harmonic bell) + subtle shimmer
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(3200, time);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(gainLevel * 0.7, time + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.36);

    this.synthesizeCymbalNoise(time, gainLevel * 0.4, 0.25, 6000);
  }

  private synthesizeCymbalNoise(time: number, gainLevel: number, decaySec: number, filterHz: number): void {
    const ctx = this.ensureContext();
    if (!this.masterGain || !this.noiseBuffer) return;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = filterHz;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(gainLevel, time + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + decaySec + 0.01);
  }

  // =========================================================================
  // TOMS (LOW / MID / HIGH)
  // =========================================================================
  playTom(time: number, pitch: "low" | "mid" | "high" = "mid", gainLevel = 0.8): void {
    const ctx = this.ensureContext();
    // The recorded kit has a rack tom and a floor tom; the middle tom is the rack
    // tom tuned down (~3 semitones), landing between the two like a real 3-tom setup.
    const played =
      pitch === "low"
        ? this.playSample("tom-floor", time, gainLevel * 0.8)
        : this.playSample("tom-high", time, gainLevel * 0.8, pitch === "mid" ? 0.84 : 1);
    if (played) return;
    if (!this.masterGain) return;

    const frequencies: Record<"low" | "mid" | "high", { start: number; end: number }> = {
      low: { start: 110, end: 65 },
      mid: { start: 160, end: 95 },
      high: { start: 220, end: 130 },
    };

    const { start, end } = frequencies[pitch];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(start, time);
    osc.frequency.exponentialRampToValueAtTime(end, time + 0.15);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(gainLevel, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  // =========================================================================
  // HANDCLAP
  // =========================================================================
  playClap(time: number, gainLevel = 0.75): void {
    const ctx = this.ensureContext();
    if (!this.masterGain || !this.noiseBuffer) return;

    // Multi-burst clap emulation (3 quick bursts + decay tail)
    [0, 0.012, 0.024].forEach((offset, idx) => {
      const isLast = idx === 2;
      const decay = isLast ? 0.12 : 0.015;

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1100;
      filter.Q.value = 3.0;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, time + offset);
      gain.gain.linearRampToValueAtTime(gainLevel * (isLast ? 0.9 : 0.6), time + offset + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + offset + decay);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      noise.start(time + offset);
      noise.stop(time + offset + decay + 0.01);
    });
  }

  dispose(): void {
    // The context is shared by the whole app, so it is never closed here.
    this.releaseOutput();
    try {
      this.masterGain?.disconnect();
    } catch {
      // already disconnected
    }
    this.ctx = null;
    this.kit = null;
    this.kitLoading = null;
    this.masterGain = null;
    this.noiseBuffer = null;
  }
}
