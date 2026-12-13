import { useState } from "react";
import { getRecentTimingSession } from "../lib/timingStore";

export interface PerformanceLogValues {
  cleanBpm: number;
  maximumBpm: number | null;
  accuracy: number;
  durationMinutes: number;
  perceivedDifficulty: number;
  notes: string;
}

// Section 25: every field here maps directly to a server-validated attempt
// field — client-side checks mirror the server's so the user gets instant
// feedback, but the server remains the source of truth (section 44).
export function PerformanceLogForm({
  defaultDuration,
  defaultBpm,
  onSubmit,
  submitting,
}: {
  defaultDuration: number;
  defaultBpm: number;
  onSubmit: (values: PerformanceLogValues) => void;
  submitting: boolean;
}) {
  const [cleanBpm, setCleanBpm] = useState(defaultBpm);
  const [maximumBpm, setMaximumBpm] = useState<string>("");
  const [accuracy, setAccuracy] = useState(90);
  const [durationMinutes, setDurationMinutes] = useState(defaultDuration);
  const [perceivedDifficulty, setPerceivedDifficulty] = useState(3);
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  // A Timing Coach take from the last 30 minutes gives a measured accuracy
  // instead of a guess. Offered, never applied silently.
  const [measured] = useState(() => getRecentTimingSession());
  const [usedMeasured, setUsedMeasured] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cleanBpm < 0) return setFormError("Speed can't be below 0.");
    if (accuracy < 0 || accuracy > 100) return setFormError("Score must be between 0 and 100.");
    if (durationMinutes <= 0) return setFormError("Minutes must be more than 0.");
    const maxBpmValue = maximumBpm.trim() === "" ? null : Number(maximumBpm);
    if (maxBpmValue !== null && cleanBpm > maxBpmValue) {
      return setFormError("Your no-mistakes speed can't be higher than the fastest speed you tried.");
    }
    setFormError(null);
    const measuredNote =
      usedMeasured && measured && accuracy === measured.accuracyPercent
        ? `Accuracy measured by Timing Coach (${measured.bpm} BPM).`
        : "";
    const finalNotes = [notes.trim(), measuredNote].filter(Boolean).join(" ");
    onSubmit({ cleanBpm, maximumBpm: maxBpmValue, accuracy, durationMinutes, perceivedDifficulty, notes: finalNotes });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 panel p-4">
      <div>
        <h3 className="font-bold">How did it go?</h3>
        <p className="text-xs text-parchment/55">Saving this tracks your progress and tells you when you're ready for the next lesson.</p>
      </div>

      {measured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gold-500/40 bg-gold-500/10 px-3 py-2 text-sm">
          <span>
            Your Timing Coach score: <strong>{measured.accuracyPercent}%</strong> at {measured.bpm} BPM
          </span>
          <button
            type="button"
            disabled={usedMeasured}
            onClick={() => {
              setAccuracy(measured.accuracyPercent);
              setUsedMeasured(true);
            }}
            className="rounded-md bg-gold-500 px-3 py-1 text-xs font-bold text-charcoal-950 hover:bg-gold-400 disabled:opacity-60"
          >
            {usedMeasured ? "Used" : "Use this score"}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Fastest speed with no mistakes (BPM)">
          <input
            type="number"
            min={0}
            value={cleanBpm}
            onChange={(e) => setCleanBpm(Number(e.target.value))}
            className="w-full rounded-md border border-charcoal-600 bg-charcoal-950 px-3 py-2"
          />
        </Field>
        <Field label="Score out of 100 (100 = no mistakes)">
          <input
            type="number"
            min={0}
            max={100}
            value={accuracy}
            onChange={(e) => setAccuracy(Number(e.target.value))}
            className="w-full rounded-md border border-charcoal-600 bg-charcoal-950 px-3 py-2"
          />
        </Field>
        <Field label="Minutes practised">
          <input
            type="number"
            min={1}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="w-full rounded-md border border-charcoal-600 bg-charcoal-950 px-3 py-2"
          />
        </Field>
      </div>

      <details className="rounded-md border border-charcoal-700 px-3 py-2">
        <summary className="cursor-pointer text-sm text-parchment/70">More details (optional)</summary>
        <div className="mt-3 space-y-4">
        <Field label="Fastest speed you tried, even with mistakes (BPM)">
          <input
            type="number"
            min={0}
            value={maximumBpm}
            onChange={(e) => setMaximumBpm(e.target.value)}
            className="w-full rounded-md border border-charcoal-600 bg-charcoal-950 px-3 py-2"
          />
        </Field>
      <Field label="How hard was it? (1 = easy, 5 = very hard)">
        <input
          type="range"
          min={1}
          max={5}
          value={perceivedDifficulty}
          onChange={(e) => setPerceivedDifficulty(Number(e.target.value))}
          className="w-full accent-gold-500"
        />
        <span className="text-sm text-parchment/60">{perceivedDifficulty}</span>
      </Field>

      <Field label="Notes">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="e.g. My left hand gets tired after 2 minutes."
          className="w-full rounded-md border border-charcoal-600 bg-charcoal-950 px-3 py-2"
        />
      </Field>

        </div>
      </details>

      {formError && (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-md bg-gold-500 py-3 font-bold text-charcoal-950 hover:bg-gold-400 disabled:opacity-50"
      >
        {submitting ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-parchment/60">{label}</span>
      {children}
    </label>
  );
}
