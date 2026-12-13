// Web Audio plumbing for the Timing Coach. Mic input and the click track run
// in ONE AudioContext so every hit and every click is stamped on the same
// clock; the maths that turns those timestamps into feedback lives in
// timingAnalysis.ts.
//
// Signal chain:  mic → high-pass 2.5 kHz (×2) → capture node → silent sink
// The high-pass removes room rumble, fans, generators and most of the sine
// metronome click, while keeping the sharp attack of a stick on a pad/snare.

import { AudioEngine } from "./AudioEngine";
import {
  OnsetDetector,
  SENSITIVITY_LEVELS,
  estimateLoopbackLatency,
  type DetectedOnset,
  type Sensitivity,
  type TimingGrid,
} from "./timingAnalysis";

const CAPTURE_WORKLET = `
class AbeleCapture extends AudioWorkletProcessor {
  constructor() { super(); this.size = 1024; this.buf = new Float32Array(this.size); this.n = 0; this.start = 0; }
  flush() { if (this.n > 0) { const out = this.buf.slice(0, this.n); this.port.postMessage({ startFrame: this.start, samples: out }, [out.buffer]); } this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      if (this.n + ch.length > this.size) this.flush();
      if (this.n === 0) this.start = currentFrame;
      this.buf.set(ch, this.n); this.n += ch.length;
      if (this.n >= this.size) this.flush();
    }
    return true;
  }
}
registerProcessor("abele-capture", AbeleCapture);
`;

export interface CalibrationResult {
  /** Measured round-trip latency, in seconds. */
  latencySeconds: number;
  /** True if the mic also picked up the metronome click itself (speaker too loud / no earphones). */
  clickLeaks: boolean;
}

export interface TakeConfig {
  bpm: number;
  notesPerBeat: number;
  bars: number;
  beatsPerBar?: number;
  countInBeats?: number;
  latencySeconds: number;
}

export interface TakeCallbacks {
  /** Fired (approximately) as each beat sounds. `beat` counts from 0 including the count-in. */
  onBeat?: (beat: number, countIn: boolean) => void;
  /** Live per-hit offset in ms for hits inside the scored section. */
  onHit?: (offsetMs: number) => void;
}

export interface TakeResult {
  onsets: number[];
  grid: TimingGrid;
}

export class MicUnavailableError extends Error {}

export class TimingCoachEngine {
  private readonly audio = new AudioEngine();
  private stream: MediaStream | null = null;
  private nodes: AudioNode[] = [];
  private detector: OnsetDetector | null = null;
  private sensitivity: Sensitivity = "medium";
  private recorded: DetectedOnset[] = [];
  private onsetListener: ((o: DetectedOnset) => void) | null = null;
  private timers: number[] = [];
  private cancelTake: (() => void) | null = null;

  get isOpen(): boolean {
    return this.stream !== null;
  }

  /** Peak transient level (0..~1) since the last read, for an input meter. */
  get level(): number {
    return this.detector?.takePeak() ?? 0;
  }

  get outputLatencySeconds(): number {
    const ctx = this.audio.context;
    return (ctx.baseLatency ?? 0) + (ctx.outputLatency ?? 0);
  }

  setVolume(percent: number): void {
    this.audio.setVolume(percent);
  }

  setSensitivity(sensitivity: Sensitivity): void {
    this.sensitivity = sensitivity;
    if (this.detector) this.detector = this.makeDetector();
  }

  async open(): Promise<void> {
    if (this.stream) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new MicUnavailableError("This browser can't use the microphone. Try Chrome on Android or Safari on iPhone.");
    }
    await this.audio.resume();
    const ctx = this.audio.context;

    try {
      // Phone voice processing smears and delays transients — turn it all off.
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (err) {
      const name = (err as { name?: string })?.name;
      throw new MicUnavailableError(
        name === "NotAllowedError"
          ? "Microphone permission was blocked. Allow it in your browser's site settings, then try again."
          : "Couldn't open the microphone. Check no other app is using it."
      );
    }

    const source = ctx.createMediaStreamSource(this.stream);
    const hp1 = ctx.createBiquadFilter();
    const hp2 = ctx.createBiquadFilter();
    for (const hp of [hp1, hp2]) {
      hp.type = "highpass";
      hp.frequency.value = 2500;
      hp.Q.value = 0.7;
    }
    const sink = ctx.createGain();
    sink.gain.value = 0;
    source.connect(hp1);
    hp1.connect(hp2);

    this.detector = this.makeDetector();
    const capture = await this.createCaptureNode(ctx);
    hp2.connect(capture);
    capture.connect(sink);
    sink.connect(ctx.destination);
    this.nodes = [source, hp1, hp2, capture, sink];
  }

  private makeDetector(): OnsetDetector {
    return new OnsetDetector({ sampleRate: this.audio.context.sampleRate, minLevel: SENSITIVITY_LEVELS[this.sensitivity] });
  }

  private handleBlock(samples: Float32Array, startTime: number): void {
    if (!this.detector) return;
    for (const onset of this.detector.process(samples, startTime)) {
      this.recorded.push(onset);
      this.onsetListener?.(onset);
    }
  }

  private async createCaptureNode(ctx: AudioContext): Promise<AudioNode> {
    if (ctx.audioWorklet && typeof AudioWorkletNode !== "undefined") {
      try {
        const url = URL.createObjectURL(new Blob([CAPTURE_WORKLET], { type: "application/javascript" }));
        await ctx.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        const node = new AudioWorkletNode(ctx, "abele-capture", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
        node.port.onmessage = (e: MessageEvent<{ startFrame: number; samples: Float32Array }>) => {
          this.handleBlock(e.data.samples, e.data.startFrame / ctx.sampleRate);
        };
        return node;
      } catch {
        // Fall through to the older API below.
      }
    }
    // Older browsers: ScriptProcessorNode. Its timestamps are coarser, but the
    // constant part of the error is absorbed by latency calibration.
    const size = 1024;
    const node = ctx.createScriptProcessor(size, 1, 1);
    node.onaudioprocess = (e) => {
      const data = new Float32Array(e.inputBuffer.getChannelData(0));
      this.handleBlock(data, e.playbackTime - (2 * size) / ctx.sampleRate);
    };
    return node;
  }

  /**
   * Loopback calibration: plays 8 sharp bursts through the speaker and times
   * how long the mic takes to hear them. Then plays 4 normal clicks to check
   * whether the click itself leaks into the mic. The room must be quiet.
   */
  async calibrate(): Promise<CalibrationResult | null> {
    await this.open();
    const ctx = this.audio.context;
    this.recorded = [];
    this.detector?.reset();

    const start = ctx.currentTime + 0.4;
    const played: number[] = [];
    for (let i = 0; i < 8; i++) {
      const t = start + i * 0.45;
      played.push(t);
      this.audio.playClosedHiHat(t, 1.0);
    }
    const clicksStart = start + 8 * 0.45 + 0.3;
    const clicks: number[] = [];
    for (let i = 0; i < 4; i++) {
      const t = clicksStart + i * 0.4;
      clicks.push(t);
      this.audio.playClick(t, i === 0 ? "PRIMARY" : "SECONDARY");
    }

    await this.wait((clicksStart + 4 * 0.4 + 0.5 - ctx.currentTime) * 1000);
    const onsetTimes = this.recorded.map((o) => o.time);
    const latency = estimateLoopbackLatency(played, onsetTimes.filter((t) => t < clicksStart - 0.1));
    if (latency === null) return null;
    const heardClicks = clicks.filter((c) => onsetTimes.some((t) => Math.abs(t - (c + latency)) < 0.03)).length;
    return { latencySeconds: latency, clickLeaks: heardClicks >= 2 };
  }

  /** Plays a count-in plus `bars` of clicks, recording every hit. Resolves when the take ends. */
  async runTake(config: TakeConfig, callbacks: TakeCallbacks = {}): Promise<TakeResult | null> {
    await this.open();
    const ctx = this.audio.context;
    const beatsPerBar = config.beatsPerBar ?? 4;
    const countIn = config.countInBeats ?? beatsPerBar;
    const scoredBeats = config.bars * beatsPerBar;
    const totalBeats = countIn + scoredBeats;
    const beatSeconds = 60 / config.bpm;
    const firstBeat = ctx.currentTime + 0.6 + this.audio.holdOutput();
    const grid: TimingGrid = {
      startTime: firstBeat + countIn * beatSeconds,
      bpm: config.bpm,
      notesPerBeat: config.notesPerBeat,
      beats: scoredBeats,
    };
    const gap = beatSeconds / config.notesPerBeat;
    const endTime = grid.startTime + scoredBeats * beatSeconds;

    this.recorded = [];
    this.detector?.reset();
    this.onsetListener = (o) => {
      const t = o.time - config.latencySeconds;
      if (t < grid.startTime - gap / 2 || t > endTime) return;
      const exact = (t - grid.startTime) / gap;
      callbacks.onHit?.((exact - Math.round(exact)) * gap * 1000);
    };

    // Lookahead scheduler: keep ~150 ms of clicks queued ahead of the audio clock.
    let nextBeat = 0;
    const schedule = () => {
      while (nextBeat < totalBeats && firstBeat + nextBeat * beatSeconds < ctx.currentTime + 0.15) {
        const beat = nextBeat;
        const time = firstBeat + beat * beatSeconds;
        const isCountIn = beat < countIn;
        const isDownbeat = isCountIn ? beat === 0 : (beat - countIn) % beatsPerBar === 0;
        this.audio.playClick(time, isDownbeat ? "PRIMARY" : isCountIn ? "SECONDARY" : "SOFT");
        const delay = Math.max(0, (time - ctx.currentTime) * 1000);
        this.timers.push(window.setTimeout(() => callbacks.onBeat?.(beat, isCountIn), delay));
        nextBeat += 1;
      }
    };
    schedule();
    const interval = window.setInterval(schedule, 25);

    const finished = await new Promise<boolean>((resolve) => {
      const done = window.setTimeout(() => resolve(true), (endTime + 0.4 - ctx.currentTime) * 1000);
      this.timers.push(done);
      this.cancelTake = () => resolve(false);
    });

    window.clearInterval(interval);
    this.audio.releaseOutput();
    this.clearTimers();
    this.cancelTake = null;
    this.onsetListener = null;
    for (const o of this.detector?.flush() ?? []) this.recorded.push(o);
    if (!finished) return null;
    return { onsets: this.recorded.map((o) => o.time), grid };
  }

  /** Abort a running take (its promise resolves to null). */
  stopTake(): void {
    this.cancelTake?.();
    this.audio.releaseOutput();
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.timers.push(window.setTimeout(resolve, Math.max(0, ms)));
    });
  }

  private clearTimers(): void {
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
  }

  /** Releases the microphone and closes the audio context. Safe to call more than once. */
  dispose(): void {
    this.stopTake();
    this.clearTimers();
    for (const node of this.nodes) {
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
      if (typeof AudioWorkletNode !== "undefined" && node instanceof AudioWorkletNode) node.port.close();
      if ("onaudioprocess" in node) (node as ScriptProcessorNode).onaudioprocess = null;
    }
    this.nodes = [];
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.detector = null;
    this.audio.dispose();
  }
}
