import { afterEach, describe, expect, it, vi } from "vitest";
import { _resetAudioOutputForTests, getAudioContext, holdOutput, outputDelay, releaseOutput, resumeAudio } from "./audioOutput";

class FakeContext {
  state = "running";
  sampleRate = 48000;
  currentTime = 0;
  outputLatency = 0;
  destination = {};
  resume = vi.fn(async () => {
    this.state = "running";
  });
  addEventListener = vi.fn();
  started = 0;
  createBuffer(_c: number, len: number) {
    return { getChannelData: () => new Float32Array(len) };
  }
  createBufferSource() {
    return { connect: vi.fn(), disconnect: vi.fn(), start: () => (this.started += 1), stop: vi.fn(), loop: false, buffer: null };
  }
}

afterEach(() => _resetAudioOutputForTests());

describe("audioOutput (Bluetooth and phone fixes)", () => {
  it("shares one AudioContext across the app", () => {
    vi.stubGlobal("AudioContext", FakeContext);
    expect(getAudioContext()).toBe(getAudioContext());
  });

  it("resumes an iOS 'interrupted' context (what happens when Bluetooth connects)", async () => {
    vi.stubGlobal("AudioContext", FakeContext);
    const ctx = getAudioContext() as unknown as FakeContext;
    ctx.state = "interrupted";
    await resumeAudio();
    expect(ctx.resume).toHaveBeenCalled();
    expect(ctx.state).toBe("running");
  });

  it("keeps the output awake while playing and adds wake-up lead time only from idle", () => {
    vi.stubGlobal("AudioContext", FakeContext);
    const ctx = getAudioContext() as unknown as FakeContext;
    expect(holdOutput()).toBeGreaterThan(0);
    expect(ctx.started).toBe(1);
    expect(holdOutput()).toBe(0);
    releaseOutput();
    releaseOutput();
  });

  it("reports Bluetooth output delay so visuals can follow the sound", () => {
    vi.stubGlobal("AudioContext", FakeContext);
    const ctx = getAudioContext() as unknown as FakeContext;
    ctx.outputLatency = 0.22;
    expect(outputDelay()).toBeCloseTo(0.22);
  });
});
