// Plays a rudiment-method exercise (src/data/rudimentMethod.ts) on the
// synthesized kit: any mix of snare, hi-hat, ride, bass drum, crash and toms
// per grid slot, with flam/drag ornaments, an optional click on every beat,
// and a one-bar count-in. Same lookahead-scheduling approach as the
// metronome, so timing stays tight regardless of UI work.

import { AudioEngine } from "./AudioEngine";
import type { KitHit, KitVoice, PlaySlot } from "../data/rudimentMethod";

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const FLAM_GRACE_SEC = 0.028;
const DRAG_GRACE_SEC = 0.022;

export interface KitPlayOptions {
  bpm: number;
  notesPerBeat: number;
  beatsPerBar?: number;
  /** Click on every beat while the pattern plays. */
  click?: boolean;
  /** Play the pattern itself (false = click only, for playing along yourself). */
  demo?: boolean;
  countInBeats?: number;
}

/** -1 during the count-in. */
export type KitStepListener = (slotIndex: number) => void;

export class KitPatternPlayer {
  private readonly audio: AudioEngine;
  private readonly ownsAudio: boolean;
  private slots: PlaySlot[] = [];
  private opts: Required<KitPlayOptions> = { bpm: 80, notesPerBeat: 4, beatsPerBar: 4, click: true, demo: true, countInBeats: 4 };
  private timer: number | null = null;
  private raf: number | null = null;
  private nextTime = 0;
  private slotCounter = 0;
  private countInLeft = 0;
  private queue: { time: number; slot: number }[] = [];
  private listeners = new Set<KitStepListener>();
  private muted = new Set<KitVoice>();
  private _playing = false;

  constructor(audio?: AudioEngine) {
    this.audio = audio ?? new AudioEngine();
    this.ownsAudio = !audio;
  }

  get playing(): boolean {
    return this._playing;
  }

  onStep(listener: KitStepListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async start(slots: PlaySlot[], options: KitPlayOptions): Promise<void> {
    this.stop();
    if (slots.length === 0) return;
    await this.audio.resume();
    // Wait for the recorded kit (fast; cached after the first load) so the
    // very first hits aren't the synthesized fallback.
    await Promise.race([this.audio.loadKit(), new Promise((r) => setTimeout(r, 1500))]);
    this.slots = slots;
    this.opts = { beatsPerBar: 4, click: true, demo: true, countInBeats: 4, ...options };
    this.slotCounter = 0;
    this.countInLeft = this.opts.countInBeats;
    this.nextTime = this.audio.currentTime + 0.08 + this.audio.holdOutput();
    this._playing = true;
    this.timer = window.setInterval(() => this.schedule(), LOOKAHEAD_MS);
    this.schedule();
    this.raf = window.requestAnimationFrame(() => this.drain());
  }

  setBpm(bpm: number): void {
    this.opts.bpm = Math.max(30, Math.min(240, bpm));
  }

  setClick(on: boolean): void {
    this.opts.click = on;
  }

  setDemo(on: boolean): void {
    this.opts.demo = on;
  }

  /** Silences instruments (e.g. to build a groove one layer at a time). */
  setMuted(voices: Iterable<KitVoice>): void {
    this.muted = new Set(voices);
  }

  stop(): void {
    this._playing = false;
    this.audio.releaseOutput();
    if (this.timer !== null) window.clearInterval(this.timer);
    if (this.raf !== null) window.cancelAnimationFrame(this.raf);
    this.timer = null;
    this.raf = null;
    this.queue = [];
  }

  dispose(): void {
    this.stop();
    this.listeners.clear();
    if (this.ownsAudio) this.audio.dispose();
  }

  private schedule(): void {
    if (!this._playing) return;
    const beat = 60 / this.opts.bpm;
    while (this.nextTime < this.audio.currentTime + SCHEDULE_AHEAD_SEC) {
      if (this.countInLeft > 0) {
        const n = this.opts.countInBeats - this.countInLeft;
        this.audio.playClick(this.nextTime, n % this.opts.beatsPerBar === 0 ? "PRIMARY" : "SECONDARY");
        this.queue.push({ time: this.nextTime, slot: -1 });
        this.countInLeft -= 1;
        this.nextTime += beat;
        continue;
      }
      const index = this.slotCounter % this.slots.length;
      const npb = this.opts.notesPerBeat;
      if (this.opts.click && this.slotCounter % npb === 0) {
        const beatIndex = Math.floor(this.slotCounter / npb);
        this.audio.playClick(this.nextTime, beatIndex % this.opts.beatsPerBar === 0 ? "PRIMARY" : "SOFT");
      }
      if (this.opts.demo) this.playSlot(this.slots[index], this.nextTime);
      this.queue.push({ time: this.nextTime, slot: index });
      this.slotCounter += 1;
      this.nextTime += beat / npb;
    }
  }

  private playSlot(slot: PlaySlot, time: number): void {
    const graceHand = slot.limb === "R" ? "L" : "R";
    const ornamentOn = slot.hits.find((h) => (h.voice === "snare" || h.voice.startsWith("tom")) && !this.muted.has(h.voice));
    if (slot.ornament && ornamentOn) {
      if (slot.ornament === "flam") {
        this.audio.playGraceNote(Math.max(0, time - FLAM_GRACE_SEC), graceHand);
      } else {
        this.audio.playGraceNote(Math.max(0, time - DRAG_GRACE_SEC * 2), graceHand);
        this.audio.playGraceNote(Math.max(0, time - DRAG_GRACE_SEC), graceHand);
      }
    }
    for (const hit of slot.hits) if (!this.muted.has(hit.voice)) this.playHit(hit, time);
    if (slot.bounce) {
      const half = 60 / this.opts.bpm / this.opts.notesPerBeat / 2;
      for (const hit of slot.hits) if (!this.muted.has(hit.voice)) this.playHit({ ...hit, level: hit.level * 0.7 }, time + half);
    }
  }

  private playHit({ voice, level }: KitHit, time: number): void {
    switch (voice) {
      case "snare":
        this.audio.playSnare(time, 0.15 + 0.8 * level, level >= 0.9);
        break;
      case "crossStick":
        this.audio.playRim(time, 0.45 + 0.5 * level);
        break;
      case "hihat":
        this.audio.playClosedHiHat(time, 0.2 + 0.45 * level);
        break;
      case "hihatOpen":
        this.audio.playOpenHiHat(time, 0.3 + 0.45 * level);
        break;
      case "hihatPedal":
        this.audio.playHiHatPedal(time, 0.4 + 0.4 * level);
        break;
      case "ride":
        this.audio.playRide(time, 0.25 + 0.4 * level);
        break;
      case "rideBell":
        this.audio.playRideBell(time, 0.3 + 0.45 * level);
        break;
      case "kick":
        this.audio.playKick(time, 0.5 + 0.45 * level);
        break;
      case "crash":
        this.audio.playCrash(time, 0.4 + 0.4 * level);
        break;
      case "tomHigh":
        this.audio.playTom(time, "high", 0.4 + 0.5 * level);
        break;
      case "tomMid":
        this.audio.playTom(time, "mid", 0.4 + 0.5 * level);
        break;
      case "tomLow":
        this.audio.playTom(time, "low", 0.4 + 0.5 * level);
        break;
    }
  }

  private drain(): void {
    if (!this._playing) return;
    const now = this.audio.currentTime - this.audio.outputDelay;
    while (this.queue.length > 0 && this.queue[0].time <= now + 0.015) {
      const { slot } = this.queue.shift()!;
      for (const l of this.listeners) l(slot);
    }
    this.raf = window.requestAnimationFrame(() => this.drain());
  }
}
