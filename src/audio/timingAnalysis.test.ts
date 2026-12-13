import { describe, expect, it } from "vitest";
import {
  OnsetDetector,
  coachTiming,
  estimateLoopbackLatency,
  scoreTiming,
  type TimingGrid,
} from "./timingAnalysis";

const SR = 48000;

// Deterministic pseudo-random so tests never flake.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000 - 0.5;
  };
}

/** A practice-pad-like signal: low noise floor plus sharp decaying noise bursts at `hitTimes`. */
function synth(durationSeconds: number, hitTimes: number[], opts: { amp?: number; floor?: number; hum?: number } = {}) {
  const rand = rng(42);
  const amp = opts.amp ?? 0.5;
  const floor = opts.floor ?? 0.002;
  const hum = opts.hum ?? 0;
  const out = new Float32Array(Math.round(durationSeconds * SR));
  for (let i = 0; i < out.length; i++) {
    out[i] = rand() * 2 * floor + hum * Math.sin((2 * Math.PI * 50 * i) / SR);
  }
  for (const t of hitTimes) {
    const start = Math.round(t * SR);
    for (let k = 0; k < SR * 0.04 && start + k < out.length; k++) {
      out[start + k] += rand() * 2 * amp * Math.exp(-k / (SR * 0.006));
    }
  }
  return out;
}

function detectAll(signal: Float32Array, startTime = 0, block = 128, minLevel?: number) {
  const det = new OnsetDetector({ sampleRate: SR, minLevel });
  const found: number[] = [];
  for (let i = 0; i < signal.length; i += block) {
    const chunk = signal.subarray(i, Math.min(i + block, signal.length));
    for (const o of det.process(chunk, startTime + i / SR)) found.push(o.time);
  }
  for (const o of det.flush()) found.push(o.time);
  return found;
}

describe("OnsetDetector", () => {
  it("finds every hit to within half a millisecond", () => {
    const hits = [0.25, 0.5, 0.75, 1.0, 1.125, 1.25, 1.375, 1.5];
    const found = detectAll(synth(2, hits));
    expect(found).toHaveLength(hits.length);
    found.forEach((t, i) => expect(Math.abs(t - hits[i])).toBeLessThan(0.0005));
  });

  it("keeps the caller's clock (block start times are honoured)", () => {
    const found = detectAll(synth(1, [0.4]), 12.5);
    expect(found).toHaveLength(1);
    expect(found[0]).toBeCloseTo(12.9, 3);
  });

  it("handles fast 16th notes at 200 BPM (75 ms apart)", () => {
    const hits = Array.from({ length: 16 }, (_, i) => 0.2 + i * 0.075);
    expect(detectAll(synth(1.6, hits))).toHaveLength(16);
  });

  it("ignores steady background noise and mains hum", () => {
    expect(detectAll(synth(2, [], { floor: 0.01, hum: 0.2 }))).toHaveLength(0);
  });

  it("does not double-trigger on the decay of one hit", () => {
    expect(detectAll(synth(1, [0.3], { amp: 0.9 }))).toHaveLength(1);
  });

  it("misses quiet hits at low sensitivity but finds them at high sensitivity", () => {
    const quiet = synth(1.5, [0.3, 0.8], { amp: 0.02, floor: 0.0005 });
    expect(detectAll(quiet, 0, 128, 0.05)).toHaveLength(0);
    expect(detectAll(quiet, 0, 128, 0.008)).toHaveLength(2);
  });
});

describe("estimateLoopbackLatency", () => {
  it("returns the median delay between played and heard sounds", () => {
    const played = [1, 1.5, 2, 2.5, 3];
    const heard = [1.081, 1.58, 2.079, 2.582, 3.08, 4.2];
    expect(estimateLoopbackLatency(played, heard)).toBeCloseTo(0.08, 3);
  });

  it("gives up when most sounds were not heard", () => {
    expect(estimateLoopbackLatency([1, 2, 3, 4], [1.08])).toBeNull();
  });
});

const grid16: TimingGrid = { startTime: 10, bpm: 100, notesPerBeat: 4, beats: 16 };
const gap16 = 60 / 100 / 4;

function playedGrid(grid: TimingGrid, offsetFn: (i: number) => number, latency = 0) {
  return Array.from({ length: grid.beats * grid.notesPerBeat }, (_, i) => grid.startTime + i * (60 / grid.bpm / grid.notesPerBeat) + offsetFn(i) + latency);
}

describe("scoreTiming", () => {
  it("scores a perfect performance at 100% and removes latency", () => {
    const r = scoreTiming(playedGrid(grid16, () => 0, 0.12), grid16, { latencySeconds: 0.12 });
    expect(r.accuracyPercent).toBe(100);
    expect(Math.abs(r.meanOffsetMs)).toBeLessThan(0.01);
    expect(r.missedNotes).toBe(0);
  });

  it("detects rushing as a negative mean offset", () => {
    const r = scoreTiming(playedGrid(grid16, () => -0.02), grid16, { latencySeconds: 0 });
    expect(r.meanOffsetMs).toBeCloseTo(-20, 1);
    expect(coachTiming(r).feedback[0].title).toMatch(/too early \(rushing\) by 20 ms/);
  });

  it("counts missed notes against accuracy", () => {
    const onsets = playedGrid(grid16, () => 0).filter((_, i) => i % 4 !== 3); // skips every "a"
    const r = scoreTiming(onsets, grid16, { latencySeconds: 0 });
    expect(r.missedNotes).toBe(16);
    expect(r.accuracyPercent).toBe(75);
  });

  it("finds the off position inside the beat (weak-hand 'e' and 'a' rushing)", () => {
    const r = scoreTiming(playedGrid(grid16, (i) => (i % 2 === 1 ? -0.025 : 0)), grid16, { latencySeconds: 0 });
    const e = r.positions.find((p) => p.label === "e")!;
    expect(e.meanOffsetMs).toBeCloseTo(-25, 1);
    const tip = coachTiming(r).feedback.find((f) => f.title.includes('"e"'));
    expect(tip?.title).toMatch(/early/);
    expect(tip?.detail).toMatch(/left-hand/);
  });

  it("detects speeding up over the take", () => {
    const n = grid16.beats * grid16.notesPerBeat;
    const r = scoreTiming(playedGrid(grid16, (i) => (-0.03 * i) / n), grid16, { latencySeconds: 0 });
    expect(r.driftMs).toBeLessThan(-10);
    expect(coachTiming(r).feedback.some((f) => f.title === "Speeding up")).toBe(true);
  });

  it("separates double hits and stray hits from timing", () => {
    const onsets = [...playedGrid(grid16, () => 0), grid16.startTime + 0.004, grid16.startTime + gap16 * 0.5];
    const r = scoreTiming(onsets, grid16, { latencySeconds: 0 });
    expect(r.doubleHits).toBe(1);
    expect(r.strayHits).toBe(1);
    expect(r.accuracyPercent).toBe(100);
  });

  it("ignores hits during the count-in and after the end", () => {
    const onsets = [grid16.startTime - 0.6, ...playedGrid(grid16, () => 0), grid16.startTime + 16 * 0.6 + 0.3];
    expect(scoreTiming(onsets, grid16, { latencySeconds: 0 }).hits).toHaveLength(64);
  });

  it("recommends a tempo increase only for clean, steady takes", () => {
    const clean = coachTiming(scoreTiming(playedGrid(grid16, () => 0), grid16, { latencySeconds: 0 }));
    expect(clean.nextBpm).toBe(104);
    const rand = rng(7);
    const messy = coachTiming(scoreTiming(playedGrid(grid16, () => rand() * 0.12), grid16, { latencySeconds: 0 }));
    expect(messy.nextBpm).toBe(92);
  });

  it("blames calibration, not the player, for a large constant shift", () => {
    const quarters: TimingGrid = { startTime: 10, bpm: 80, notesPerBeat: 1, beats: 16 };
    const v = coachTiming(scoreTiming(playedGrid(quarters, () => 0.12), quarters, { latencySeconds: 0 }));
    expect(v.headline).toMatch(/shifted/);
    expect(v.nextBpm).toBe(80);
    expect(v.feedback[0].detail).toMatch(/Recalibrate/);
  });

  it("asks to fix the setup when almost nothing was heard", () => {
    const r = scoreTiming([grid16.startTime], grid16, { latencySeconds: 0 });
    expect(coachTiming(r).headline).toMatch(/couldn't hear/);
  });
});

describe("end-to-end: synthetic recording → detector → score", () => {
  it("measures a known 15 ms drag through the whole pipeline", () => {
    const grid: TimingGrid = { startTime: 0.5, bpm: 90, notesPerBeat: 2, beats: 8 };
    const latency = 0.09;
    const hits = playedGrid(grid, () => 0.015, latency);
    const onsets = detectAll(synth(6.5, hits));
    const r = scoreTiming(onsets, grid, { latencySeconds: latency });
    expect(r.hits).toHaveLength(16);
    expect(r.meanOffsetMs).toBeGreaterThan(14);
    expect(r.meanOffsetMs).toBeLessThan(16);
  });
});
