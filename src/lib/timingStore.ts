// Timing Coach persistence: calibration, last-used settings and a short
// history of scored takes. Kept under its own LocalStorage key (not inside the
// main JSON db) because calibration is device-specific — it must never sync to
// another phone — and the history is small and capped.

import { STORAGE_NAMESPACE } from "./storage/keys";
import type { Sensitivity } from "../audio/timingAnalysis";

export const TIMING_STORAGE_KEY = `${STORAGE_NAMESPACE}:timingCoach`;
const MAX_SESSIONS = 60;

export interface TimingCalibration {
  /** Round-trip latency measured by the loopback test, ms. */
  latencyMs: number;
  /** Output latency the browser reported at calibration time, ms (to adjust if the audio route changes). */
  outputLatencyMs: number;
  clickLeaks: boolean;
  calibratedAt: string;
}

export interface TimingSettings {
  bpm: number;
  notesPerBeat: number;
  bars: number;
  sensitivity: Sensitivity;
  /** Manual fine-tune added on top of calibration, ms. */
  fineTuneMs: number;
  volume: number;
}

export interface TimingSession {
  id: string;
  at: string;
  bpm: number;
  notesPerBeat: number;
  bars: number;
  accuracyPercent: number;
  meanOffsetMs: number;
  consistencyMs: number;
  driftMs: number;
  missedNotes: number;
}

export interface TimingStoreShape {
  calibration: TimingCalibration | null;
  settings: TimingSettings;
  sessions: TimingSession[];
}

export const DEFAULT_TIMING_SETTINGS: TimingSettings = {
  bpm: 80,
  notesPerBeat: 2,
  bars: 8,
  sensitivity: "medium",
  fineTuneMs: 0,
  volume: 70,
};

function empty(): TimingStoreShape {
  return { calibration: null, settings: { ...DEFAULT_TIMING_SETTINGS }, sessions: [] };
}

export function loadTimingStore(): TimingStoreShape {
  try {
    const raw = window.localStorage.getItem(TIMING_STORAGE_KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Partial<TimingStoreShape>;
    return {
      calibration: parsed.calibration ?? null,
      settings: { ...DEFAULT_TIMING_SETTINGS, ...(parsed.settings ?? {}) },
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return empty();
  }
}

function save(store: TimingStoreShape): void {
  try {
    window.localStorage.setItem(TIMING_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage blocked or full — the coach still works for this visit.
  }
}

export function saveTimingSettings(settings: TimingSettings): void {
  save({ ...loadTimingStore(), settings });
}

export function saveCalibration(calibration: TimingCalibration | null): void {
  save({ ...loadTimingStore(), calibration });
}

export function addTimingSession(session: TimingSession): void {
  const store = loadTimingStore();
  save({ ...store, sessions: [session, ...store.sessions].slice(0, MAX_SESSIONS) });
}

/** The most recent take if it happened within `maxAgeMinutes` — used to prefill the practice log. */
export function getRecentTimingSession(maxAgeMinutes = 30, now = Date.now()): TimingSession | null {
  const latest = loadTimingStore().sessions[0];
  if (!latest) return null;
  return now - new Date(latest.at).getTime() <= maxAgeMinutes * 60_000 ? latest : null;
}

/**
 * Latency to subtract from every hit, in seconds: the calibrated round trip,
 * corrected if the browser now reports a different output latency (e.g.
 * Bluetooth earphones connected after calibrating), plus the manual fine-tune.
 * Without calibration, falls back to the browser's own (usually optimistic) estimate.
 */
export function effectiveLatencySeconds(
  calibration: TimingCalibration | null,
  currentOutputLatencyMs: number,
  fineTuneMs: number
): number {
  const base = calibration
    ? calibration.latencyMs + (currentOutputLatencyMs - calibration.outputLatencyMs)
    : currentOutputLatencyMs + 20;
  return Math.max(0, base + fineTuneMs) / 1000;
}
