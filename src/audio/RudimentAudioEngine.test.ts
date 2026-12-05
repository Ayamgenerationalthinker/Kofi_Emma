import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { RudimentAudioEngine } from "./RudimentAudioEngine";
import { AudioEngine } from "./AudioEngine";
import { PAS_RUDIMENTS, getRudimentById } from "../data/rudiments";
import { installWebAudioMock, uninstallWebAudioMock } from "../test/webAudioMock";

describe("RudimentAudioEngine", () => {
  let audioEngine: AudioEngine;
  let rudimentEngine: RudimentAudioEngine;

  beforeEach(() => {
    installWebAudioMock();
    audioEngine = new AudioEngine();
    rudimentEngine = new RudimentAudioEngine(audioEngine);
  });

  afterEach(() => {
    rudimentEngine.dispose();
    audioEngine.dispose();
    uninstallWebAudioMock();
  });

  it("loads and starts single paradiddle with count-in", async () => {
    const paradiddle = getRudimentById("pas-16");
    expect(paradiddle).toBeDefined();

    const stepsReceived: any[] = [];
    rudimentEngine.onStep((step) => {
      stepsReceived.push(step);
    });

    await rudimentEngine.start(paradiddle!, 100, "LISTEN", 1);
    expect(rudimentEngine.running).toBe(true);
    expect(rudimentEngine.currentMode).toBe("LISTEN");

    rudimentEngine.stop();
    expect(rudimentEngine.running).toBe(false);
  });

  it("supports mode switching between LISTEN, METRONOME_AND_RUDIMENT, and PRACTICE", async () => {
    const roll = getRudimentById("pas-01");
    await rudimentEngine.start(roll!, 90, "LISTEN", 0);
    expect(rudimentEngine.currentMode).toBe("LISTEN");

    rudimentEngine.setMode("METRONOME_AND_RUDIMENT");
    expect(rudimentEngine.currentMode).toBe("METRONOME_AND_RUDIMENT");

    rudimentEngine.setMode("PRACTICE");
    expect(rudimentEngine.currentMode).toBe("PRACTICE");

    rudimentEngine.stop();
  });

  it("supports live tempo changes with setBpm", async () => {
    const flam = getRudimentById("pas-20");
    await rudimentEngine.start(flam!, 60, "LISTEN", 0);

    rudimentEngine.setBpm(120);
    expect(rudimentEngine.running).toBe(true);

    rudimentEngine.stop();
  });

  it("contains all 40 PAS rudiments in the dataset", () => {
    expect(PAS_RUDIMENTS.length).toBe(40);

    // Verify categories
    const rolls = PAS_RUDIMENTS.filter((r) => r.category === "ROLL");
    const paradiddles = PAS_RUDIMENTS.filter((r) => r.category === "PARADIDDLE");
    const flams = PAS_RUDIMENTS.filter((r) => r.category === "FLAM");
    const drags = PAS_RUDIMENTS.filter((r) => r.category === "DRAG");

    expect(rolls.length).toBe(15);
    expect(paradiddles.length).toBe(4);
    expect(flams.length).toBe(11);
    expect(drags.length).toBe(10);
  });

  it("every rudiment has valid stroke structure and BPM bounds", () => {
    for (const r of PAS_RUDIMENTS) {
      expect(r.strokes.length).toBeGreaterThan(0);
      expect(r.minBpm).toBeGreaterThanOrEqual(40);
      expect(r.maxBpm).toBeLessThanOrEqual(200);
      expect(r.defaultBpm).toBeGreaterThanOrEqual(r.minBpm);
      expect(r.defaultBpm).toBeLessThanOrEqual(r.maxBpm);
      expect(r.description.length).toBeGreaterThan(10);
      expect(r.evennessTip.length).toBeGreaterThan(5);
      expect(r.kitApplication.length).toBeGreaterThan(5);
    }
  });

  /** Runs the scheduler once with the audio clock at `clock` seconds, collecting what got scheduled. */
  async function scheduleFor(id: string, bpm: number, mode: "LISTEN" | "PRACTICE", clock: number) {
    vi.useFakeTimers();
    let now = 0;
    vi.spyOn(audioEngine, "currentTime", "get").mockImplementation(() => now);
    const grace = vi.spyOn(audioEngine, "playGraceNote");
    const main = [
      vi.spyOn(audioEngine, "playAccentStroke"),
      vi.spyOn(audioEngine, "playSnareTap"),
      vi.spyOn(audioEngine, "playSnareDiddle"),
    ];
    const click = vi.spyOn(audioEngine, "playClick");
    await rudimentEngine.start(getRudimentById(id)!, bpm, mode, 0);
    now = clock;
    vi.advanceTimersByTime(30);
    rudimentEngine.stop();
    vi.useRealTimers();
    const mainTimes = main.flatMap((m) => m.mock.calls.map((c) => c[0] as number)).sort((a, b) => a - b);
    return { graceTimes: grace.mock.calls.map((c) => c[0] as number), mainTimes, clickTimes: click.mock.calls.map((c) => c[0] as number) };
  }

  it("plays a flam as one grace note 28 ms before its main note, not as a separate beat", async () => {
    const { graceTimes, mainTimes } = await scheduleFor("pas-20", 60, "LISTEN", 1.0); // Flam: (fl)R (fl)L at 16ths
    expect(mainTimes.length).toBeGreaterThanOrEqual(4);
    // Main notes are evenly spaced 16ths (0.25 s at 60 BPM) — grace strokes take no slot.
    for (let i = 1; i < mainTimes.length; i++) expect(mainTimes[i] - mainTimes[i - 1]).toBeCloseTo(0.25, 5);
    for (const g of graceTimes) expect(mainTimes.some((m) => Math.abs(m - g - 0.028) < 1e-6)).toBe(true);
  });

  it("plays a drag as exactly two grace notes before its main note", async () => {
    const { graceTimes, mainTimes } = await scheduleFor("pas-38", 60, "LISTEN", 2.0); // Single ratamacue: one drag per 4 notes
    const gracesBefore = mainTimes.map((m) => graceTimes.filter((g) => g < m && m - g < 0.05).length);
    expect(gracesBefore.every((n) => n === 0 || n === 2)).toBe(true);
    const dragged = gracesBefore.map((n, i) => (n === 2 ? i : -1)).filter((i) => i >= 0);
    expect(dragged.length).toBeGreaterThanOrEqual(1);
    for (let k = 1; k < dragged.length; k++) expect(dragged[k] - dragged[k - 1]).toBe(4);
  });

  it("plays sextuplet rudiments at 6 notes per beat with one click per beat", async () => {
    const { mainTimes, clickTimes } = await scheduleFor("pas-19", 60, "PRACTICE", 2.05); // paradiddle-diddle
    expect(mainTimes).toHaveLength(0); // PRACTICE = click only
    for (let i = 1; i < clickTimes.length; i++) expect(clickTimes[i] - clickTimes[i - 1]).toBeCloseTo(1.0, 5);
    const listen = await scheduleFor("pas-19", 60, "LISTEN", 1.05);
    for (let i = 1; i < listen.mainTimes.length; i++) expect(listen.mainTimes[i] - listen.mainTimes[i - 1]).toBeCloseTo(1 / 6, 5);
  });
});
