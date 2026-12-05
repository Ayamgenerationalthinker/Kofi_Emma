import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PerformanceLogForm } from "./PerformanceLogForm";
import { addTimingSession } from "../lib/timingStore";

describe("PerformanceLogForm", () => {
  it("submits the entered values", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PerformanceLogForm defaultDuration={10} defaultBpm={100} onSubmit={onSubmit} submitting={false} />);

    await user.click(screen.getByRole("button", { name: /mark attempt/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ cleanBpm: 100, accuracy: 90, durationMinutes: 10, maximumBpm: null })
    );
  });

  it("rejects a maximum BPM lower than the clean BPM (section 25 validation)", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PerformanceLogForm defaultDuration={10} defaultBpm={140} onSubmit={onSubmit} submitting={false} />);

    const maxBpmInput = screen.getByLabelText(/maximum bpm/i);
    await user.clear(maxBpmInput);
    await user.type(maxBpmInput, "100");

    await user.click(screen.getByRole("button", { name: /mark attempt/i }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/cannot exceed maximum/i);
  });

  it("offers a recent Timing Coach score and logs it as measured", async () => {
    addTimingSession({
      id: "t1",
      at: new Date().toISOString(),
      bpm: 96,
      notesPerBeat: 4,
      bars: 8,
      accuracyPercent: 83,
      meanOffsetMs: -6,
      consistencyMs: 14,
      driftMs: 0,
      missedNotes: 2,
    });
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PerformanceLogForm defaultDuration={10} defaultBpm={96} onSubmit={onSubmit} submitting={false} />);

    await user.click(screen.getByRole("button", { name: /use measured accuracy/i }));
    await user.click(screen.getByRole("button", { name: /mark attempt/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ accuracy: 83, notes: expect.stringMatching(/measured by Timing Coach/) })
    );
  });

  it("does not offer a stale Timing Coach score", () => {
    addTimingSession({
      id: "t2",
      at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      bpm: 96,
      notesPerBeat: 4,
      bars: 8,
      accuracyPercent: 83,
      meanOffsetMs: 0,
      consistencyMs: 10,
      driftMs: 0,
      missedNotes: 0,
    });
    render(<PerformanceLogForm defaultDuration={10} defaultBpm={96} onSubmit={vi.fn()} submitting={false} />);
    expect(screen.queryByRole("button", { name: /use measured accuracy/i })).not.toBeInTheDocument();
  });
});
