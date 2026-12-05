import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIMING_SETTINGS,
  TIMING_STORAGE_KEY,
  addTimingSession,
  effectiveLatencySeconds,
  loadTimingStore,
  saveCalibration,
} from "./timingStore";

const cal = { latencyMs: 120, outputLatencyMs: 40, clickLeaks: false, calibratedAt: "2026-12-05T10:00:00Z" };

describe("timingStore", () => {
  it("starts empty with default settings and survives corrupt data", () => {
    expect(loadTimingStore().settings).toEqual(DEFAULT_TIMING_SETTINGS);
    window.localStorage.setItem(TIMING_STORAGE_KEY, "{not json");
    expect(loadTimingStore().sessions).toEqual([]);
  });

  it("keeps calibration and caps history at 60 takes, newest first", () => {
    saveCalibration(cal);
    for (let i = 0; i < 65; i++) {
      addTimingSession({ id: `s${i}`, at: new Date().toISOString(), bpm: 80, notesPerBeat: 2, bars: 8, accuracyPercent: i, meanOffsetMs: 0, consistencyMs: 0, driftMs: 0, missedNotes: 0 });
    }
    const store = loadTimingStore();
    expect(store.calibration).toEqual(cal);
    expect(store.sessions).toHaveLength(60);
    expect(store.sessions[0].id).toBe("s64");
  });
});

describe("effectiveLatencySeconds", () => {
  it("uses the calibrated round trip plus fine-tune", () => {
    expect(effectiveLatencySeconds(cal, 40, 6)).toBeCloseTo(0.126, 5);
  });

  it("adds extra output delay when the audio route changes (e.g. Bluetooth)", () => {
    expect(effectiveLatencySeconds(cal, 220, 0)).toBeCloseTo(0.3, 5);
  });

  it("falls back to the browser estimate without calibration", () => {
    expect(effectiveLatencySeconds(null, 50, 0)).toBeCloseTo(0.07, 5);
  });
});
