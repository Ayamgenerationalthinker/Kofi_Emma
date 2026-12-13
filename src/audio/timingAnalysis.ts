// Timing Coach analysis core: finds stick hits in microphone audio and scores
// them against the metronome grid. Pure, synchronous, DOM-free code so it can
// be unit-tested with synthetic signals (see timingAnalysis.test.ts). The Web
// Audio plumbing that feeds it lives in TimingCoachEngine.ts.
//
// Scope, stated honestly in the UI too: this detects WHEN a hit happens on a
// single surface (practice pad, snare, or any one drum). It does not tell
// kick, snare and hi-hat apart, and it does not judge sound quality.

// ---------------------------------------------------------------------------
// Onset (hit) detection
// ---------------------------------------------------------------------------

export interface OnsetDetectorOptions {
  sampleRate: number;
  /** Absolute floor the transient envelope must exceed (after high-pass). 0.02 ≈ medium sensitivity. */
  minLevel?: number;
  /** How far above the running background level a hit must jump. */
  ratio?: number;
  /** Minimum gap between two detected hits, in seconds. 16ths at 240 BPM are 62 ms apart. */
  refractorySeconds?: number;
}

export interface DetectedOnset {
  /** Time of the hit in the caller's clock (e.g. AudioContext time), in seconds. */
  time: number;
  /** Peak transient level reached within ~10 ms after the hit. */
  peak: number;
}

/**
 * Streaming hit detector. Feed it consecutive blocks of mono samples along
 * with the clock time of each block's first sample; it returns the hits whose
 * peak window has completed. Works on the first difference of the signal (a
 * cheap high-pass) with an instant-attack peak follower compared against a
 * slow background tracker, so steady noise (fans, generators, room hum) raises
 * the bar instead of triggering hits. Timing is sample-accurate: a hit is
 * stamped at the first sample that crosses the threshold.
 */
export class OnsetDetector {
  private readonly sampleRate: number;
  private readonly minLevel: number;
  private readonly ratio: number;
  private readonly refractorySamples: number;
  private readonly fastDecay: number;
  private readonly slowAlpha: number;
  private readonly peakWindowSamples: number;
  private readonly warmupSamples: number;
  private samplesSeen = 0;
  private peakSinceRead = 0;

  private prevSample = 0;
  private fastEnv = 0;
  private slowEnv = 0;
  private samplesSinceHit = Number.POSITIVE_INFINITY;
  private armed = true;
  private pending: { time: number; peak: number; remaining: number } | null = null;

  constructor(opts: OnsetDetectorOptions) {
    this.sampleRate = opts.sampleRate;
    this.minLevel = opts.minLevel ?? 0.02;
    this.ratio = opts.ratio ?? 4;
    this.refractorySamples = Math.round((opts.refractorySeconds ?? 0.05) * opts.sampleRate);
    // ~4 ms release for the fast follower, ~120 ms time constant for the background.
    this.fastDecay = Math.exp(-1 / (0.004 * opts.sampleRate));
    this.slowAlpha = 1 - Math.exp(-1 / (0.12 * opts.sampleRate));
    this.peakWindowSamples = Math.round(0.01 * opts.sampleRate);
    // Listen to the room for 150 ms before reporting hits, so the background
    // tracker has learned the noise level (recording always starts before the count-in).
    this.warmupSamples = Math.round(0.15 * opts.sampleRate);
  }

  reset(): void {
    this.prevSample = 0;
    this.fastEnv = 0;
    this.slowEnv = 0;
    this.samplesSinceHit = Number.POSITIVE_INFINITY;
    this.armed = true;
    this.pending = null;
    this.samplesSeen = 0;
  }

  /** Current transient envelope, 0..~1 — handy for an input level meter. */
  get level(): number {
    return this.fastEnv;
  }

  /** Highest envelope level since the last call — for meters that sample slower than hits decay. */
  takePeak(): number {
    const p = this.peakSinceRead;
    this.peakSinceRead = 0;
    return p;
  }

  process(block: Float32Array, blockStartTime: number): DetectedOnset[] {
    const out: DetectedOnset[] = [];
    for (let i = 0; i < block.length; i++) {
      const x = block[i];
      const d = Math.abs(x - this.prevSample);
      this.prevSample = x;

      this.fastEnv = d > this.fastEnv ? d : this.fastEnv * this.fastDecay;
      if (this.fastEnv > this.peakSinceRead) this.peakSinceRead = this.fastEnv;
      const threshold = Math.max(this.minLevel, this.slowEnv * this.ratio);

      if (this.pending) {
        if (this.fastEnv > this.pending.peak) this.pending.peak = this.fastEnv;
        this.pending.remaining -= 1;
        if (this.pending.remaining <= 0) {
          out.push({ time: this.pending.time, peak: this.pending.peak });
          this.pending = null;
        }
      }

      // Re-arm once the envelope has clearly fallen back, or after a generous
      // timeout so a very fast roll that never fully decays still registers.
      if (!this.armed && (this.fastEnv < threshold * 0.5 || this.samplesSinceHit > this.refractorySamples * 3)) {
        this.armed = true;
      }

      this.samplesSeen += 1;
      const warmedUp = this.samplesSeen > this.warmupSamples;
      // During warm-up, track the background quickly.
      if (!warmedUp) this.slowEnv += (this.fastEnv - this.slowEnv) * 0.01;

      if (warmedUp && this.armed && this.samplesSinceHit >= this.refractorySamples && this.fastEnv > threshold) {
        if (this.pending) out.push({ time: this.pending.time, peak: this.pending.peak });
        this.pending = {
          time: blockStartTime + i / this.sampleRate,
          peak: this.fastEnv,
          remaining: this.peakWindowSamples,
        };
        this.samplesSinceHit = 0;
        this.armed = false;
      } else {
        this.samplesSinceHit += 1;
      }

      this.slowEnv += (this.fastEnv - this.slowEnv) * this.slowAlpha;
    }
    return out;
  }

  /** Emit a hit still waiting for its peak window to close (call when recording stops). */
  flush(): DetectedOnset[] {
    if (!this.pending) return [];
    const p = this.pending;
    this.pending = null;
    return [{ time: p.time, peak: p.peak }];
  }
}

export const SENSITIVITY_LEVELS = {
  low: 0.05,
  medium: 0.02,
  high: 0.008,
} as const;
export type Sensitivity = keyof typeof SENSITIVITY_LEVELS;

// ---------------------------------------------------------------------------
// Latency calibration
// ---------------------------------------------------------------------------

/**
 * Round-trip latency from a loopback test: the app plays known sounds through
 * the speaker and the mic hears them. For each played time, take the first
 * detected onset within the search window after it; return the median delay
 * in seconds, or null when fewer than half the sounds were heard.
 */
export function estimateLoopbackLatency(
  playedTimes: number[],
  onsetTimes: number[],
  maxDelaySeconds = 0.5
): number | null {
  const delays: number[] = [];
  for (const played of playedTimes) {
    const heard = onsetTimes.find((t) => t >= played - 0.002 && t <= played + maxDelaySeconds);
    if (heard !== undefined) delays.push(heard - played);
  }
  if (delays.length < Math.ceil(playedTimes.length / 2)) return null;
  return median(delays);
}

// ---------------------------------------------------------------------------
// Scoring against the grid
// ---------------------------------------------------------------------------

export interface TimingGrid {
  /** Clock time of the first scored note (beat 1 after the count-in), in seconds. */
  startTime: number;
  bpm: number;
  /** Notes per beat the player is asked to play: 1 = quarters, 2 = 8ths, 3 = triplets, 4 = 16ths. */
  notesPerBeat: number;
  /** Number of beats that are scored. */
  beats: number;
}

export interface TimingOptions {
  /** Seconds to subtract from every onset (measured round-trip latency). */
  latencySeconds: number;
  /** A hit within this many ms of its note counts as on time. Defaults to min(30 ms, 20% of the note gap). */
  toleranceMs?: number;
}

export interface ScoredHit {
  noteIndex: number;
  /** Position inside the beat: 0 = the beat itself, 1 = "e" (16ths) / "&" (8ths), ... */
  position: number;
  /** Negative = early (rushing), positive = late (dragging). */
  offsetMs: number;
}

export interface PositionStats {
  position: number;
  label: string;
  meanOffsetMs: number;
  count: number;
}

export interface TimingReport {
  bpm: number;
  notesPerBeat: number;
  expectedNotes: number;
  hits: ScoredHit[];
  /** Hits that landed between notes (more than 40% of a gap away) — not scored for timing. */
  strayHits: number;
  /** Extra hits on a note that already had a closer hit (flams, double bounces). */
  doubleHits: number;
  missedNotes: number;
  toleranceMs: number;
  meanOffsetMs: number;
  /** Standard deviation of offsets: lower = steadier. */
  consistencyMs: number;
  onTimeHits: number;
  /** On-time notes as a share of ALL expected notes, so missed notes count against you. 0-100. */
  accuracyPercent: number;
  /** Mean offset in the second half minus the first half: negative = speeding up. */
  driftMs: number;
  positions: PositionStats[];
}

const POSITION_LABELS: Record<number, string[]> = {
  1: ["Beat"],
  2: ["Beat", "&"],
  3: ["Beat", "trip", "let"],
  4: ["Beat", "e", "&", "a"],
};

export function positionLabel(notesPerBeat: number, position: number): string {
  return POSITION_LABELS[notesPerBeat]?.[position] ?? `${position + 1}`;
}

export function scoreTiming(onsetTimes: number[], grid: TimingGrid, opts: TimingOptions): TimingReport {
  const gap = 60 / grid.bpm / grid.notesPerBeat;
  const expectedNotes = grid.beats * grid.notesPerBeat;
  const toleranceMs = opts.toleranceMs ?? Math.min(30, gap * 1000 * 0.2);

  const best = new Map<number, number>(); // noteIndex -> offset seconds (closest hit)
  let strayHits = 0;
  let doubleHits = 0;

  for (const raw of onsetTimes) {
    const t = raw - opts.latencySeconds;
    const exact = (t - grid.startTime) / gap;
    const noteIndex = Math.round(exact);
    // Ignore anything clearly before the first note or after the last one
    // (count-in noise, the stick coming down after the end).
    if (noteIndex < 0 || noteIndex >= expectedNotes) continue;
    const offset = (exact - noteIndex) * gap;
    if (Math.abs(offset) > gap * 0.4) {
      strayHits += 1;
      continue;
    }
    const existing = best.get(noteIndex);
    if (existing === undefined) {
      best.set(noteIndex, offset);
    } else {
      doubleHits += 1;
      if (Math.abs(offset) < Math.abs(existing)) best.set(noteIndex, offset);
    }
  }

  const hits: ScoredHit[] = [...best.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([noteIndex, offset]) => ({
      noteIndex,
      position: noteIndex % grid.notesPerBeat,
      offsetMs: offset * 1000,
    }));

  const offsets = hits.map((h) => h.offsetMs);
  const meanOffsetMs = mean(offsets);
  const consistencyMs = stdDev(offsets);
  const onTimeHits = offsets.filter((o) => Math.abs(o) <= toleranceMs).length;

  const half = expectedNotes / 2;
  const firstHalf = hits.filter((h) => h.noteIndex < half).map((h) => h.offsetMs);
  const secondHalf = hits.filter((h) => h.noteIndex >= half).map((h) => h.offsetMs);
  const driftMs = firstHalf.length >= 3 && secondHalf.length >= 3 ? mean(secondHalf) - mean(firstHalf) : 0;

  const positions: PositionStats[] = [];
  for (let p = 0; p < grid.notesPerBeat; p++) {
    const at = hits.filter((h) => h.position === p).map((h) => h.offsetMs);
    positions.push({ position: p, label: positionLabel(grid.notesPerBeat, p), meanOffsetMs: mean(at), count: at.length });
  }

  return {
    bpm: grid.bpm,
    notesPerBeat: grid.notesPerBeat,
    expectedNotes,
    hits,
    strayHits,
    doubleHits,
    missedNotes: expectedNotes - hits.length,
    toleranceMs,
    meanOffsetMs,
    consistencyMs,
    onTimeHits,
    accuracyPercent: expectedNotes > 0 ? Math.round((onTimeHits / expectedNotes) * 100) : 0,
    driftMs,
    positions,
  };
}

// ---------------------------------------------------------------------------
// Coaching feedback — turns numbers into what a teacher would actually say
// ---------------------------------------------------------------------------

export type FeedbackTone = "good" | "warn" | "info";

export interface FeedbackItem {
  tone: FeedbackTone;
  title: string;
  detail: string;
}

export interface CoachVerdict {
  /** Short headline for the session. */
  headline: string;
  feedback: FeedbackItem[];
  /** What to set the metronome to next time. */
  nextBpm: number;
  nextStepReason: string;
}

export function coachTiming(report: TimingReport): CoachVerdict {
  const feedback: FeedbackItem[] = [];
  const played = report.hits.length;

  if (played < Math.max(4, report.expectedNotes * 0.25)) {
    return {
      headline: "I couldn't hear enough hits",
      feedback: [
        {
          tone: "warn",
          title: "Too few hits detected",
          detail:
            "Move the phone closer to your pad (30-60 cm), raise the sensitivity, or play a little louder. Make sure you play every note of the chosen subdivision.",
        },
      ],
      nextBpm: report.bpm,
      nextStepReason: "Same tempo — fix the setup first, then try again.",
    };
  }

  const mean = report.meanOffsetMs;

  // Rock-steady hits that are ALL shifted by a big constant amount: no human
  // plays like that — it's almost always an audio-delay (calibration) problem,
  // so don't tell the player to slow down for it.
  if (Math.abs(mean) > 45 && report.consistencyMs < 20) {
    return {
      headline: "Steady — but everything is shifted",
      feedback: [
        {
          tone: "warn",
          title: `Every hit is ${Math.abs(mean).toFixed(0)} ms ${mean < 0 ? "early" : "late"} by the same amount`,
          detail:
            "That's almost certainly your phone's audio delay, not your playing. Recalibrate (no earphones, quiet room). If you play with Bluetooth earphones, use the fine-tune slider or switch to wired earphones.",
        },
        {
          tone: "good",
          title: `Spacing ±${report.consistencyMs.toFixed(0)} ms`,
          detail: "The distance between your notes is very even — once calibration is fixed your score should jump.",
        },
      ],
      nextBpm: report.bpm,
      nextStepReason: "Same tempo — recalibrate, then take it again.",
    };
  }

  if (Math.abs(mean) <= 8) {
    feedback.push({
      tone: "good",
      title: "Centred on the click",
      detail: `On average you land ${Math.abs(mean).toFixed(0)} ms from the beat — that's right on time.`,
    });
  } else if (mean < 0) {
    feedback.push({
      tone: "warn",
      title: `A little too early (rushing) by ${Math.abs(mean).toFixed(0)} ms`,
      detail:
        "You're playing ahead of the click. Relax your grip, breathe out, and let the click come to you — think of sitting slightly 'behind' the beat until the habit is gone.",
    });
  } else {
    feedback.push({
      tone: "warn",
      title: `A little too late (dragging) by ${mean.toFixed(0)} ms`,
      detail:
        "You're landing behind the click. Start each stroke from a higher, ready position so the stick is already moving down when the beat arrives.",
    });
  }

  const c = report.consistencyMs;
  if (c <= 12) {
    feedback.push({ tone: "good", title: "Very steady", detail: `Your hits vary by only ±${c.toFixed(0)} ms — professional-level consistency.` });
  } else if (c <= 22) {
    feedback.push({ tone: "info", title: "Fairly steady", detail: `Your hits vary by ±${c.toFixed(0)} ms. Aim for under ±12 ms before pushing the tempo.` });
  } else {
    feedback.push({
      tone: "warn",
      title: "Uneven spacing",
      detail: `Your hits vary by ±${c.toFixed(0)} ms. Drop the tempo 10-15 BPM and focus on making every note exactly the same distance apart.`,
    });
  }

  // Which part of the beat is off, relative to the player's own average.
  if (report.notesPerBeat > 1) {
    const offenders = report.positions
      .filter((p) => p.position !== 0 && p.count >= 3 && Math.abs(p.meanOffsetMs - mean) > 12)
      .sort((a, b) => Math.abs(b.meanOffsetMs - mean) - Math.abs(a.meanOffsetMs - mean));
    if (offenders.length > 0) {
      const names = offenders.map((p) => `"${p.label}"`).join(" and ");
      const early = offenders[0].meanOffsetMs < mean;
      const weakHandHint =
        report.notesPerBeat === 4 || report.notesPerBeat === 2
          ? " If you're playing alternating strokes starting with your right hand, these are your left-hand notes — give that hand extra slow, isolated practice."
          : "";
      feedback.push({
        tone: "warn",
        title: `Your ${names} ${offenders.length > 1 ? "are" : "is"} ${early ? "early" : "late"}`,
        detail: `Those notes land ${early ? "ahead of" : "behind"} where they should be compared with the rest of the beat.${weakHandHint}`,
      });
    }
  }

  if (report.driftMs <= -10) {
    feedback.push({
      tone: "warn",
      title: "Speeding up",
      detail: `You got ${Math.abs(report.driftMs).toFixed(0)} ms earlier in the second half. Excitement pushes the tempo — the most common habit church drummers need to break. Count out loud through the second half.`,
    });
  } else if (report.driftMs >= 10) {
    feedback.push({
      tone: "warn",
      title: "Slowing down",
      detail: `You got ${report.driftMs.toFixed(0)} ms later in the second half — usually a sign of tiring hands. Build stamina at a slower tempo before going longer.`,
    });
  }

  const missedShare = report.missedNotes / report.expectedNotes;
  if (missedShare > 0.1) {
    feedback.push({
      tone: "info",
      title: `${report.missedNotes} notes not heard`,
      detail:
        "Either those notes were skipped, or they were too soft for the mic. Keep the volume of every stroke even — ghost notes come later.",
    });
  }
  if (report.doubleHits > Math.max(2, report.expectedNotes * 0.05)) {
    feedback.push({
      tone: "info",
      title: "Double hits",
      detail: `${report.doubleHits} notes had two hits close together. Check both sticks start from the same height.`,
    });
  }

  let nextBpm = report.bpm;
  let nextStepReason: string;
  if (report.accuracyPercent >= 90 && c <= 15) {
    nextBpm = report.bpm + 4;
    nextStepReason = "Clean and steady — move up 4 BPM next time.";
  } else if (report.accuracyPercent >= 75) {
    nextStepReason = "Good work — stay at this tempo until you score 90%+ with steady spacing.";
  } else {
    nextBpm = Math.max(40, report.bpm - 8);
    nextStepReason = "Slow down 8 BPM. Speed is built on clean, slow repetitions — never the other way round.";
  }

  const headline =
    report.accuracyPercent >= 90
      ? "Excellent timing"
      : report.accuracyPercent >= 75
        ? "Solid — keep refining"
        : report.accuracyPercent >= 50
          ? "Getting there"
          : "Slow it down and rebuild";

  return { headline, feedback, nextBpm, nextStepReason };
}

// ---------------------------------------------------------------------------
// Small stats helpers
// ---------------------------------------------------------------------------

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1));
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
