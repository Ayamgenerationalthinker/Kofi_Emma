import { AudioEngine } from "./AudioEngine";
import type { RudimentDefinition } from "../data/rudiments";
import { toNotes, type RudimentNote } from "../data/rudimentMethod";
import { clampBpm, stepSecondsFor } from "./MetronomeEngine";

/** Notes per quarter-note beat for each rudiment subdivision. */
export function notesPerBeatFor(subdivision: string): number {
  switch (subdivision) {
    case "8th":
      return 2;
    case "triplet":
      return 3;
    case "sextuplet":
      return 6;
    case "32nd":
      return 8;
    case "16th":
    default:
      return 4;
  }
}

/** Beats per bar, counting a 6/8 bar as two dotted-quarter beats (same as the click). */
export function beatsPerBarFor(timeSignature: string): number {
  if (timeSignature === "6/8" || timeSignature === "2/4") return 2;
  if (timeSignature === "3/4") return 3;
  return 4;
}

export type RudimentPlayMode = "LISTEN" | "METRONOME_AND_RUDIMENT" | "PRACTICE";

export interface RudimentAudioStep {
  strokeIndex: number;
  time: number;
  isCountIn: boolean;
  countInBeat?: number;
}

export type RudimentStepCallback = (step: RudimentAudioStep) => void;

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const FLAM_OFFSET_SEC = 0.028; // 28ms grace note offset for flams
const DRAG_OFFSET_SEC = 0.022; // 22ms per drag diddle grace note

export class RudimentAudioEngine {
  private audioEngine: AudioEngine;
  private timerId: number | null = null;
  private rafId: number | null = null;
  private isPlaying = false;

  private rudiment: RudimentDefinition | null = null;
  /** Rhythmic notes; flam/drag grace strokes ride on their main note and take no slot. */
  private strokes: RudimentNote[] = [];
  private bpm = 80;
  private mode: RudimentPlayMode = "LISTEN";
  private countInBars = 1;

  private stepSeconds = 0.25;
  private nextEventTime = 0;
  private currentStrokeIndex = 0;
  /** Notes since the count-in ended — drives the click, independent of the sticking's length. */
  private noteCounter = 0;
  private isCountInProgress = false;
  private currentCountInBeat = 0;
  private totalCountInBeats = 4;

  private scheduledQueue: RudimentAudioStep[] = [];
  private stepListeners = new Set<RudimentStepCallback>();

  constructor(audioEngine?: AudioEngine) {
    this.audioEngine = audioEngine || new AudioEngine();
  }

  get running(): boolean {
    return this.isPlaying;
  }

  get currentMode(): RudimentPlayMode {
    return this.mode;
  }

  onStep(callback: RudimentStepCallback): () => void {
    this.stepListeners.add(callback);
    return () => this.stepListeners.delete(callback);
  }

  async start(
    rudiment: RudimentDefinition,
    bpm: number,
    mode: RudimentPlayMode = "LISTEN",
    countInBars = 1,
    useAlternateSticking = false
  ): Promise<void> {
    await this.audioEngine.resume();
    this.stop();
    // Make sure the recorded kit is ready so the first strokes aren't the synth fallback.
    await Promise.race([this.audioEngine.loadKit(), new Promise((r) => setTimeout(r, 1500))]);

    this.rudiment = rudiment;
    this.bpm = clampBpm(bpm);
    this.mode = mode;
    this.countInBars = countInBars;
    this.strokes = toNotes(useAlternateSticking && rudiment.alternateStrokes ? rudiment.alternateStrokes : rudiment.strokes);

    this.stepSeconds = stepSecondsFor(this.bpm, rudiment.subdivision);
    const beatsPerBar = beatsPerBarFor(rudiment.timeSignature);
    this.totalCountInBeats = countInBars * beatsPerBar;
    this.isCountInProgress = countInBars > 0;
    this.currentCountInBeat = 0;
    this.currentStrokeIndex = 0;

    this.nextEventTime = this.audioEngine.currentTime + 0.05 + this.audioEngine.holdOutput();
    this.isPlaying = true;

    this.timerId = window.setInterval(() => this.scheduler(), LOOKAHEAD_MS);
    this.rafId = window.requestAnimationFrame(() => this.drainQueue());
  }

  setBpm(bpm: number): void {
    this.bpm = clampBpm(bpm);
    if (this.rudiment) {
      this.stepSeconds = stepSecondsFor(this.bpm, this.rudiment.subdivision);
    }
  }

  setMode(mode: RudimentPlayMode): void {
    this.mode = mode;
  }

  stop(): void {
    this.isPlaying = false;
    this.audioEngine.releaseOutput();
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.scheduledQueue = [];
    this.currentStrokeIndex = 0;
    this.isCountInProgress = false;
  }

  dispose(): void {
    this.stop();
    this.stepListeners.clear();
  }

  private scheduler(): void {
    if (!this.isPlaying || !this.rudiment) return;

    while (this.nextEventTime < this.audioEngine.currentTime + SCHEDULE_AHEAD_SEC) {
      if (this.isCountInProgress) {
        this.scheduleCountInBeat(this.nextEventTime);
        const beatDuration = 60 / this.bpm;
        this.nextEventTime += beatDuration;
        this.currentCountInBeat += 1;

        if (this.currentCountInBeat >= this.totalCountInBeats) {
          this.isCountInProgress = false;
          this.currentStrokeIndex = 0;
          this.noteCounter = 0;
        }
      } else {
        this.scheduleRudimentStroke(this.nextEventTime, this.currentStrokeIndex);
        this.noteCounter += 1;
        this.nextEventTime += this.stepSeconds;
        this.currentStrokeIndex = (this.currentStrokeIndex + 1) % this.strokes.length;
      }
    }
  }

  private scheduleCountInBeat(time: number): void {
    const beatsPerBar = beatsPerBarFor(this.rudiment?.timeSignature ?? "4/4");
    const beatInBar = (this.currentCountInBeat % beatsPerBar) + 1;
    const isDownbeat = beatInBar === 1;

    // Metronome count-in sound
    this.audioEngine.playClick(time, isDownbeat ? "PRIMARY" : "SECONDARY");

    this.scheduledQueue.push({
      strokeIndex: -1,
      time,
      isCountIn: true,
      countInBeat: beatInBar,
    });
  }

  private scheduleRudimentStroke(time: number, index: number): void {
    const stroke = this.strokes[index];
    if (!stroke) return;

    const playDemo = this.mode === "LISTEN" || this.mode === "METRONOME_AND_RUDIMENT";
    const playMetronome = this.mode === "METRONOME_AND_RUDIMENT" || this.mode === "PRACTICE";

    // One click per beat, whatever the subdivision (2, 3, 4, 6 or 8 notes per
    // beat) and whatever the sticking's length — counted continuously so the
    // click stays on the beat even when the sticking crosses the barline.
    const perBeat = notesPerBeatFor(this.rudiment?.subdivision ?? "16th");
    if (playMetronome && this.noteCounter % perBeat === 0) {
      const beatsPerBar = beatsPerBarFor(this.rudiment?.timeSignature ?? "4/4");
      const beat = Math.floor(this.noteCounter / perBeat);
      this.audioEngine.playClick(time, beat % beatsPerBar === 0 ? "PRIMARY" : "SOFT");
    }


    // Play Rudiment demonstration sound if enabled
    if (playDemo && !stroke.rest) {
      // Grace notes come from the OTHER hand, just before the main note.
      const graceHand = stroke.hand === "R" ? "L" : "R";
      if (stroke.ornament === "drag") {
        this.audioEngine.playGraceNote(Math.max(0, time - DRAG_OFFSET_SEC * 2), graceHand);
        this.audioEngine.playGraceNote(Math.max(0, time - DRAG_OFFSET_SEC), graceHand);
      } else if (stroke.ornament === "flam") {
        this.audioEngine.playGraceNote(Math.max(0, time - FLAM_OFFSET_SEC), graceHand);
      }
      if (stroke.accent) {
        // Accented stroke
        this.audioEngine.playAccentStroke(time, stroke.hand);
      } else if (stroke.diddle) {
        // Rebound diddle
        this.audioEngine.playSnareDiddle(time, stroke.hand);
      } else {
        // Standard tap stroke
        this.audioEngine.playSnareTap(time, stroke.hand);
      }
      if (stroke.bounce) {
        // Second half of a bounced double (single dragadiddle's "RR").
        this.audioEngine.playSnareDiddle(time + this.stepSeconds / 2, stroke.hand);
      }
    }

    this.scheduledQueue.push({
      // Highlight the main stroke's box in the sticking display.
      strokeIndex: stroke.strokeIndex,
      time,
      isCountIn: false,
    });
  }

  private drainQueue(): void {
    if (!this.isPlaying) return;

    const now = this.audioEngine.currentTime - this.audioEngine.outputDelay;
    while (this.scheduledQueue.length > 0 && this.scheduledQueue[0].time <= now + 0.02) {
      const step = this.scheduledQueue.shift()!;
      for (const listener of this.stepListeners) {
        listener(step);
      }
    }

    this.rafId = window.requestAnimationFrame(() => this.drainQueue());
  }
}
