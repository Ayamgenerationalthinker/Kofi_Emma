import { PhotoHeader } from "../components/media/PhotoHeader";
import { PHOTOS } from "../data/photos";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Headphones,
  Info,
  Mic,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Square,
  Target,
  TrendingUp,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { MicUnavailableError, TimingCoachEngine } from "../audio/TimingCoachEngine";
import {
  coachTiming,
  scoreTiming,
  type CoachVerdict,
  type FeedbackTone,
  type Sensitivity,
  type TimingReport,
} from "../audio/timingAnalysis";
import {
  addTimingSession,
  effectiveLatencySeconds,
  loadTimingStore,
  saveCalibration,
  saveTimingSettings,
  type TimingCalibration,
  type TimingSession,
  type TimingSettings,
} from "../lib/timingStore";
import { newId } from "../lib/localDb";
import { useWakeLock } from "../hooks/useWakeLock";
import { outputDelay } from "../audio/audioOutput";

type Phase = "idle" | "calibrating" | "recording" | "results";

const SUBDIVISIONS: { notesPerBeat: number; label: string; hint: string }[] = [
  { notesPerBeat: 1, label: "Quarters", hint: "1 note per click" },
  { notesPerBeat: 2, label: "8ths", hint: "2 notes per click" },
  { notesPerBeat: 3, label: "Triplets", hint: "3 notes per click" },
  { notesPerBeat: 4, label: "16ths", hint: "4 notes per click" },
];
const BAR_OPTIONS = [4, 8, 16];
const SENSITIVITIES: { value: Sensitivity; label: string }[] = [
  { value: "low", label: "Low (loud room)" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High (soft pad)" },
];
const MIN_BPM = 40;
const MAX_BPM = 220;

function subdivisionLabel(n: number): string {
  return SUBDIVISIONS.find((s) => s.notesPerBeat === n)?.label ?? `${n}/beat`;
}

function describeOffset(ms: number): string {
  if (Math.abs(ms) < 5) return "Centred";
  return ms < 0 ? `Rushing ${Math.abs(ms).toFixed(0)} ms` : `Dragging ${ms.toFixed(0)} ms`;
}

export function TimingCoach() {
  const initial = useMemo(() => loadTimingStore(), []);
  // Links from a rudiment exercise preset the tempo and subdivision (?bpm=96&notes=4).
  const [params] = useSearchParams();
  const [settings, setSettings] = useState<TimingSettings>(() => {
    const bpm = Number(params.get("bpm"));
    const notes = Number(params.get("notes"));
    return {
      ...initial.settings,
      ...(bpm >= MIN_BPM && bpm <= MAX_BPM ? { bpm: Math.round(bpm) } : {}),
      ...(SUBDIVISIONS.some((s) => s.notesPerBeat === notes) ? { notesPerBeat: notes } : {}),
    };
  });
  const [calibration, setCalibration] = useState<TimingCalibration | null>(initial.calibration);
  const [sessions, setSessions] = useState<TimingSession[]>(initial.sessions);

  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [beatDisplay, setBeatDisplay] = useState<{ beat: number; countIn: boolean } | null>(null);
  const [liveHits, setLiveHits] = useState<number[]>([]);
  const [level, setLevel] = useState(0);
  const [report, setReport] = useState<TimingReport | null>(null);
  const [verdict, setVerdict] = useState<CoachVerdict | null>(null);

  const engineRef = useRef<TimingCoachEngine | null>(null);
  const rafRef = useRef<number | null>(null);
  const wakeLock = useWakeLock();

  const getEngine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new TimingCoachEngine();
    return engineRef.current;
  }, []);

  // Release the microphone and audio context when leaving the page.
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    saveTimingSettings(settings);
    engineRef.current?.setSensitivity(settings.sensitivity);
    engineRef.current?.setVolume(settings.volume);
  }, [settings]);

  const update = <K extends keyof TimingSettings>(key: K, value: TimingSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const startMeter = () => {
    // Peak-hold: a stick hit's envelope fades within milliseconds, far faster
    // than one animation frame, so hold the highest reading and let it fall.
    let shown = 0;
    const tick = () => {
      const now = Math.min(1, (engineRef.current?.level ?? 0) * 4);
      shown = Math.max(now, shown * 0.92);
      setLevel(shown);
      rafRef.current = requestAnimationFrame(tick);
    };
    if (rafRef.current === null) rafRef.current = requestAnimationFrame(tick);
  };
  const stopMeter = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setLevel(0);
  };

  const prepareEngine = async () => {
    const engine = getEngine();
    engine.setSensitivity(settings.sensitivity);
    engine.setVolume(settings.volume);
    await engine.open();
    return engine;
  };

  const handleError = (err: unknown) => {
    setError(err instanceof MicUnavailableError ? err.message : "Something went wrong with the audio. Reload the page and try again.");
    setPhase("idle");
    stopMeter();
    wakeLock.release();
  };

  async function runCalibration() {
    setError(null);
    setNotice(null);
    setPhase("calibrating");
    try {
      const engine = await prepareEngine();
      startMeter();
      const result = await engine.calibrate();
      stopMeter();
      setPhase("idle");
      if (!result) {
        setError(
          "Calibration couldn't hear the test sounds. Turn your media volume up, unplug earphones for calibration, keep the room quiet and try again."
        );
        return;
      }
      const cal: TimingCalibration = {
        latencyMs: Math.round(result.latencySeconds * 1000),
        outputLatencyMs: Math.round(engine.outputLatencySeconds * 1000),
        clickLeaks: result.clickLeaks,
        calibratedAt: new Date().toISOString(),
      };
      setCalibration(cal);
      saveCalibration(cal);
      setNotice(`Calibrated: your phone's audio delay is ${cal.latencyMs} ms. This is now removed from every measurement.`);
    } catch (err) {
      handleError(err);
    }
  }

  async function runTake() {
    setError(null);
    setNotice(null);
    setReport(null);
    setVerdict(null);
    setLiveHits([]);
    setBeatDisplay(null);
    setPhase("recording");
    wakeLock.request();
    try {
      const engine = await prepareEngine();
      startMeter();
      const latencySeconds = effectiveLatencySeconds(
        calibration,
        engine.outputLatencySeconds * 1000,
        settings.fineTuneMs
      );
      const result = await engine.runTake(
        { bpm: settings.bpm, notesPerBeat: settings.notesPerBeat, bars: settings.bars, latencySeconds },
        {
          onBeat: (beat, countIn) => setBeatDisplay({ beat, countIn }),
          onHit: (offset) => setLiveHits((h) => [...h.slice(-31), offset]),
        }
      );
      stopMeter();
      wakeLock.release();
      if (!result) {
        setPhase("idle");
        return;
      }
      const r = scoreTiming(result.onsets, result.grid, { latencySeconds });
      const v = coachTiming(r);
      setReport(r);
      setVerdict(v);
      setPhase("results");
      if (r.hits.length >= 4) {
        const session: TimingSession = {
          id: newId(),
          at: new Date().toISOString(),
          bpm: r.bpm,
          notesPerBeat: r.notesPerBeat,
          bars: settings.bars,
          accuracyPercent: r.accuracyPercent,
          meanOffsetMs: Math.round(r.meanOffsetMs * 10) / 10,
          consistencyMs: Math.round(r.consistencyMs * 10) / 10,
          driftMs: Math.round(r.driftMs * 10) / 10,
          missedNotes: r.missedNotes,
        };
        addTimingSession(session);
        setSessions((s) => [session, ...s].slice(0, 60));
      }
    } catch (err) {
      handleError(err);
    }
  }

  function stopTake() {
    engineRef.current?.stopTake();
  }

  const busy = phase === "calibrating" || phase === "recording";

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <PhotoHeader photo={PHOTOS.stageLights} title="Timing Coach" className="mt-2">
        Play along with the click on a practice pad or snare. The app listens through your microphone and shows you exactly
        where your timing drifts, then tells you what to work on next.
      </PhotoHeader>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-danger/50 bg-danger/10 p-4 text-sm text-parchment">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-success/50 bg-success/10 p-4 text-sm text-parchment">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          {notice}
        </div>
      )}

      {phase === "recording" ? (
        <LiveTake
          beat={beatDisplay}
          bars={settings.bars}
          liveHits={liveHits}
          level={level}
          toleranceMs={Math.min(30, (60000 / settings.bpm / settings.notesPerBeat) * 0.2)}
          bpm={settings.bpm}
          notesPerBeat={settings.notesPerBeat}
          onStop={stopTake}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            {phase === "results" && report && verdict && (
              <Results
                report={report}
                verdict={verdict}
                onRetry={runTake}
                onApplyNextBpm={() => {
                  update("bpm", verdict.nextBpm);
                  setPhase("idle");
                }}
              />
            )}

            {/* Setup */}
            <section className="panel p-5 md:p-6">
              <h2 className="text-xl font-bold">Set up your take</h2>

              <div className="mt-4">
                <span className="text-xs font-semibold text-parchment/60">Tempo</span>
                <div className="mt-1 flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Slower"
                    onClick={() => update("bpm", Math.max(MIN_BPM, settings.bpm - 2))}
                    className="panel-raised p-3 hover:border-gold-500/40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <div className="min-w-[90px] text-center">
                    <span className="font-display text-4xl font-black">{settings.bpm}</span>
                    <span className="ml-1 text-sm font-bold text-gold-400">BPM</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Faster"
                    onClick={() => update("bpm", Math.min(MAX_BPM, settings.bpm + 2))}
                    className="panel-raised p-3 hover:border-gold-500/40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <input
                  type="range"
                  aria-label="Tempo"
                  min={MIN_BPM}
                  max={MAX_BPM}
                  value={settings.bpm}
                  onChange={(e) => update("bpm", Number(e.target.value))}
                  className="mt-3 w-full accent-gold-500"
                />
              </div>

              <div className="mt-5">
                <span className="text-xs font-semibold text-parchment/60">What you'll play (every note, even strokes)</span>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {SUBDIVISIONS.map((s) => (
                    <button
                      key={s.notesPerBeat}
                      type="button"
                      aria-pressed={settings.notesPerBeat === s.notesPerBeat}
                      onClick={() => update("notesPerBeat", s.notesPerBeat)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition ${
                        settings.notesPerBeat === s.notesPerBeat
                          ? "border-gold-500 bg-gold-500/10 text-gold-300"
                          : "border-charcoal-700 bg-charcoal-950/60 text-parchment/70 hover:border-charcoal-600"
                      }`}
                    >
                      <span className="block text-sm font-bold">{s.label}</span>
                      <span className="block text-[11px] text-parchment/50">{s.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-parchment/60">Length</span>
                  <select
                    value={settings.bars}
                    onChange={(e) => update("bars", Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-charcoal-700 bg-charcoal-950 px-3 py-2 text-sm"
                  >
                    {BAR_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b} bars (~{Math.round((b * 4 * 60) / settings.bpm)} s)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-parchment/60">Mic sensitivity</span>
                  <select
                    value={settings.sensitivity}
                    onChange={(e) => update("sensitivity", e.target.value as Sensitivity)}
                    className="mt-1 w-full rounded-lg border border-charcoal-700 bg-charcoal-950 px-3 py-2 text-sm"
                  >
                    {SENSITIVITIES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-xs font-semibold text-parchment/60">Click volume: {settings.volume}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={settings.volume}
                    onChange={(e) => update("volume", Number(e.target.value))}
                    className="mt-1 w-full accent-gold-500"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={runTake}
                disabled={busy}
                className="btn-stage mt-6 min-h-[56px] w-full text-lg"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                {phase === "results" ? "Start another take" : "Start take"}
              </button>
              {!calibration && (
                <p className="mt-2 text-center text-xs text-warning">
                  Calibrate once first for accurate numbers — it takes 6 seconds.
                </p>
              )}
              <BluetoothNote />
            </section>
          </div>

          <aside className="space-y-6">
            <CalibrationCard
              calibration={calibration}
              busy={busy}
              calibrating={phase === "calibrating"}
              level={level}
              fineTuneMs={settings.fineTuneMs}
              onFineTune={(v) => update("fineTuneMs", v)}
              onCalibrate={runCalibration}
            />
            <History sessions={sessions} />
            <HowItWorks />
          </aside>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function LiveTake({
  beat,
  bars,
  liveHits,
  level,
  toleranceMs,
  bpm,
  notesPerBeat,
  onStop,
}: {
  beat: { beat: number; countIn: boolean } | null;
  bars: number;
  liveHits: number[];
  level: number;
  toleranceMs: number;
  bpm: number;
  notesPerBeat: number;
  onStop: () => void;
}) {
  const countInBeats = 4;
  const scoredBeat = beat && !beat.countIn ? beat.beat - countInBeats : -1;
  const bar = scoredBeat >= 0 ? Math.floor(scoredBeat / 4) + 1 : 0;
  const beatInBar = beat ? (beat.countIn ? beat.beat : scoredBeat % 4) + 1 : 0;
  const range = 60;

  return (
    <section className="panel p-6 text-center md:p-10">
      <p className="text-sm text-gold-300">
        {bpm} BPM, {subdivisionLabel(notesPerBeat).toLowerCase()}
      </p>
      {!beat ? (
        <p className="mt-6 text-lg font-bold text-parchment/70">Get ready…</p>
      ) : beat.countIn ? (
        <div className="mt-4">
          <p className="text-sm font-semibold text-parchment/60">Count-in — start playing on the next "1"</p>
          <p className="font-display text-7xl font-black text-gold-400" aria-live="polite">
            {beatInBar}
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <p className="text-sm font-semibold text-parchment/60">
            Bar {bar} of {bars}
          </p>
          <div className="mt-3 flex justify-center gap-3" aria-hidden="true">
            {[1, 2, 3, 4].map((b) => (
              <span
                key={b}
                className={`h-5 w-5 rounded-full transition ${b === beatInBar ? (b === 1 ? "bg-gold-400" : "bg-parchment") : "bg-charcoal-700"}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Live hit strip */}
      <div className="mx-auto mt-8 max-w-xl">
        <div className="flex justify-between text-[11px] font-semibold text-parchment/50">
          <span>← Early</span>
          <span>On the beat</span>
          <span>Late →</span>
        </div>
        <div className="relative mt-1 h-14 panel-raised">
          <div
            className="absolute inset-y-0 bg-success/10"
            style={{ left: `${50 - (toleranceMs / range) * 50}%`, right: `${50 - (toleranceMs / range) * 50}%` }}
          />
          <div className="absolute inset-y-0 left-1/2 w-px bg-parchment/40" />
          {liveHits.map((ms, i) => {
            const x = 50 + (Math.max(-range, Math.min(range, ms)) / range) * 50;
            const fresh = i === liveHits.length - 1;
            const ok = Math.abs(ms) <= toleranceMs;
            return (
              <span
                key={i}
                className={`absolute top-2 bottom-2 w-1 -translate-x-1/2 rounded-full ${ok ? "bg-success" : "bg-warning"}`}
                style={{ left: `${x}%`, opacity: fresh ? 1 : 0.25 + (0.6 * i) / Math.max(1, liveHits.length) }}
              />
            );
          })}
        </div>
        <p className="mt-2 text-xs text-parchment/50" aria-live="polite">
          {liveHits.length > 0
            ? `Last hit: ${describeOffset(liveHits[liveHits.length - 1])}`
            : "Hits will appear here as you play."}
        </p>
      </div>

      <InputMeter level={level} />

      <button
        type="button"
        onClick={onStop}
        className="mx-auto mt-8 flex items-center gap-2 panel-raised px-6 py-3 text-sm font-bold hover:border-danger/50"
      >
        <Square className="h-4 w-4 fill-current" aria-hidden="true" />
        Stop
      </button>
    </section>
  );
}

function InputMeter({ level }: { level: number }) {
  return (
    <div className="mx-auto mt-6 max-w-xs">
      <div className="flex items-center gap-2 text-[11px] font-semibold text-parchment/50">
        <Mic className="h-3.5 w-3.5" aria-hidden="true" /> Mic input
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-charcoal-800">
        <div className="h-full rounded-full bg-gold-500 transition-[width] duration-75" style={{ width: `${Math.round(level * 100)}%` }} />
      </div>
    </div>
  );
}

const TONE_STYLES: Record<FeedbackTone, string> = {
  good: "border-success/40 bg-success/10",
  warn: "border-warning/40 bg-warning/10",
  info: "border-charcoal-700 bg-charcoal-950/60",
};

function Results({
  report,
  verdict,
  onRetry,
  onApplyNextBpm,
}: {
  report: TimingReport;
  verdict: CoachVerdict;
  onRetry: () => void;
  onApplyNextBpm: () => void;
}) {
  const heard = report.hits.length;
  return (
    <section className="panel p-5 shadow-[inset_0_0_0_1px_rgb(var(--c-gold-500)/0.25)] md:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-gold-300">
            {report.bpm} BPM, {subdivisionLabel(report.notesPerBeat).toLowerCase()}
          </p>
          <h2 className="mt-1 text-xl font-black md:text-2xl">{verdict.headline}</h2>
        </div>
        <div className="text-right">
          <span className="font-display text-5xl font-black text-parchment">{report.accuracyPercent}%</span>
          <p className="text-[11px] text-parchment/50">notes within ±{report.toleranceMs.toFixed(0)} ms</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={Target} label="Average" value={describeOffset(report.meanOffsetMs)} />
        <Stat icon={Gauge} label="Steadiness" value={`±${report.consistencyMs.toFixed(0)} ms`} />
        <Stat icon={Mic} label="Notes heard" value={`${heard} / ${report.expectedNotes}`} />
        <Stat
          icon={TrendingUp}
          label="Over the take"
          value={Math.abs(report.driftMs) < 6 ? "Held tempo" : report.driftMs < 0 ? "Sped up" : "Slowed down"}
        />
      </div>

      <HitChart report={report} />

      {report.notesPerBeat > 1 && <PositionBreakdown report={report} />}

      <h3 className="mt-6 font-display text-lg font-bold">Coach's notes</h3>
      <ul className="mt-2 space-y-2">
        {verdict.feedback.map((f) => (
          <li key={f.title} className={`rounded-xl border p-3 ${TONE_STYLES[f.tone]}`}>
            <p className="text-sm font-bold text-parchment">{f.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-parchment/70">{f.detail}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-2xl border border-gold-500/40 bg-gold-500/10 p-4">
        <p className="font-display text-lg font-bold text-gold-300">Next step</p>
        <p className="mt-1 text-sm text-parchment">{verdict.nextStepReason}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {verdict.nextBpm !== report.bpm && (
            <button
              type="button"
              onClick={onApplyNextBpm}
              className="rounded-xl bg-gold-500 px-4 py-2 text-sm font-black text-charcoal-950 hover:bg-gold-400"
            >
              Set tempo to {verdict.nextBpm} BPM
            </button>
          )}
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-2 panel-raised px-4 py-2 text-sm font-bold hover:border-gold-500/40"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try again at {report.bpm} BPM
          </button>
        </div>
        <p className="mt-3 text-[11px] text-parchment/50">
          Logging a curriculum attempt in the next 30 minutes? The practice log can fill in this accuracy for you.
        </p>
      </div>
    </section>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Target; label: string; value: string }) {
  return (
    <div className="panel-raised p-3">
      <div className="flex items-center gap-1.5 text-xs text-parchment/50">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </div>
      <p className="mt-1 text-sm font-bold text-parchment">{value}</p>
    </div>
  );
}

/** Every scored note left to right; dots above the line were early, below were late. */
function HitChart({ report }: { report: TimingReport }) {
  const width = 600;
  const height = 140;
  const range = 60;
  const y = (ms: number) => height / 2 + (Math.max(-range, Math.min(range, ms)) / range) * (height / 2 - 8);
  const x = (i: number) => 8 + (i / Math.max(1, report.expectedNotes - 1)) * (width - 16);
  const tolTop = y(-report.toleranceMs);
  const tolBottom = y(report.toleranceMs);
  return (
    <figure className="mt-6">
      <figcaption className="flex justify-between text-[11px] font-semibold text-parchment/50">
        <span>Every note, start → end</span>
        <span>
          <span className="text-success">●</span> on time &nbsp; <span className="text-warning">●</span> off
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-1 w-full panel-raised"
        role="img"
        aria-label={`Timing of ${report.hits.length} notes. Above the centre line is early, below is late.`}
      >
        <rect x={0} y={tolTop} width={width} height={tolBottom - tolTop} className="fill-success/10" />
        <line x1={0} x2={width} y1={height / 2} y2={height / 2} className="stroke-parchment/30" strokeWidth={1} />
        <text x={6} y={14} className="fill-parchment/40 text-[10px]">
          early
        </text>
        <text x={6} y={height - 6} className="fill-parchment/40 text-[10px]">
          late
        </text>
        {report.hits.map((h) => (
          <circle
            key={h.noteIndex}
            cx={x(h.noteIndex)}
            cy={y(h.offsetMs)}
            r={3}
            className={Math.abs(h.offsetMs) <= report.toleranceMs ? "fill-success" : "fill-warning"}
          />
        ))}
      </svg>
    </figure>
  );
}

function PositionBreakdown({ report }: { report: TimingReport }) {
  const range = 40;
  return (
    <div className="mt-6">
      <h3 className="font-display text-lg font-bold">Where in the beat</h3>
      <div className="mt-2 space-y-2">
        {report.positions.map((p) => {
          const clamped = Math.max(-range, Math.min(range, p.meanOffsetMs));
          const pct = (Math.abs(clamped) / range) * 50;
          return (
            <div key={p.position} className="grid grid-cols-[48px_1fr_92px] items-center gap-3 text-xs">
              <span className="font-bold text-parchment">"{p.label}"</span>
              <div className="relative h-3 rounded-full bg-charcoal-800">
                <div className="absolute inset-y-0 left-1/2 w-px bg-parchment/40" />
                <div
                  className={`absolute inset-y-0 rounded-full ${Math.abs(p.meanOffsetMs) <= 10 ? "bg-success" : "bg-warning"}`}
                  style={clamped < 0 ? { right: "50%", width: `${pct}%` } : { left: "50%", width: `${pct}%` }}
                />
              </div>
              <span className="text-right text-parchment/70">{p.count ? describeOffset(p.meanOffsetMs) : "not heard"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CalibrationCard({
  calibration,
  busy,
  calibrating,
  level,
  fineTuneMs,
  onFineTune,
  onCalibrate,
}: {
  calibration: TimingCalibration | null;
  busy: boolean;
  calibrating: boolean;
  level: number;
  fineTuneMs: number;
  onFineTune: (v: number) => void;
  onCalibrate: () => void;
}) {
  return (
    <section className="panel p-5">
      <h2 className="text-xl font-bold">Calibration</h2>
      <p className="mt-1 text-xs leading-relaxed text-parchment/60">
        Every phone has a small audio delay. Calibration measures it so your scores are fair. Put the phone on a table,
        turn media volume up, unplug earphones, and stay quiet for 6 seconds.
      </p>

      {calibration ? (
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-success">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Delay: {calibration.latencyMs} ms
        </p>
      ) : (
        <p className="mt-3 text-sm font-semibold text-warning">Not calibrated yet</p>
      )}

      {calibration?.clickLeaks && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs text-parchment/80">
          <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          The mic can hear the click through the speaker, so it may count clicks as your hits. Use wired earphones for
          your takes (best), or lower the click volume.
        </div>
      )}

      {calibrating && <InputMeter level={level} />}

      <button
        type="button"
        onClick={onCalibrate}
        disabled={busy}
        className="mt-4 w-full rounded-xl border border-gold-500/50 bg-gold-500/10 px-4 py-2.5 text-sm font-bold text-gold-300 hover:bg-gold-500/20 disabled:opacity-50"
      >
        {calibrating ? "Listening…" : calibration ? "Recalibrate" : "Calibrate now"}
      </button>

      <details className="mt-4 text-xs text-parchment/60">
        <summary className="cursor-pointer font-semibold">Fine-tune (advanced)</summary>
        <p className="mt-2">
          Using Bluetooth earphones, or every take says you're early/late by the same amount? Nudge this. Positive values
          treat your hits as earlier.
        </p>
        <label className="mt-2 block">
          <span className="font-semibold">Adjustment: {fineTuneMs > 0 ? "+" : ""}{fineTuneMs} ms</span>
          <input
            type="range"
            min={-80}
            max={250}
            step={2}
            value={fineTuneMs}
            onChange={(e) => onFineTune(Number(e.target.value))}
            className="mt-1 w-full accent-gold-500"
          />
        </label>
      </details>
    </section>
  );
}

function History({ sessions }: { sessions: TimingSession[] }) {
  if (sessions.length === 0) return null;
  const recent = sessions.slice(0, 8);
  return (
    <section className="panel p-5">
      <h2 className="text-xl font-bold">Recent takes</h2>
      <ul className="mt-3 divide-y divide-charcoal-800">
        {recent.map((s) => (
          <li key={s.id} className="flex items-center justify-between py-2 text-xs">
            <div>
              <p className="font-bold text-parchment">
                {s.bpm} BPM · {subdivisionLabel(s.notesPerBeat)}
              </p>
              <p className="text-parchment/50">
                {new Date(s.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {describeOffset(s.meanOffsetMs)} · ±
                {s.consistencyMs.toFixed(0)} ms
              </p>
            </div>
            <span
              className={`text-base font-black ${s.accuracyPercent >= 90 ? "text-success" : s.accuracyPercent >= 75 ? "text-gold-300" : "text-warning"}`}
            >
              {s.accuracyPercent}%
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="panel p-5 text-xs leading-relaxed text-parchment/60">
      <h2 className="flex items-center gap-2 text-base font-bold text-parchment/80">
        <Info className="h-4 w-4" aria-hidden="true" />
        What it measures
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-4">
        <li>When each stroke lands compared with where it should be, to the millisecond.</li>
        <li>Works best on one surface: a practice pad, snare, or any single drum. It doesn't tell kick, snare and hi-hat apart.</li>
        <li>Play every note of the subdivision you chose with even volume — rests and ghost notes count as missed.</li>
        <li>Everything is processed on your phone. No audio is recorded or uploaded.</li>
      </ul>
    </section>
  );
}

/**
 * Bluetooth delays sound by 0.15–0.3 s and, with the mic on, many phones switch
 * Bluetooth to low-quality "headset" mode. Say so instead of giving unfair scores.
 */
function BluetoothNote() {
  const [delayMs, setDelayMs] = useState(0);
  useEffect(() => {
    const read = () => setDelayMs(Math.round(outputDelay() * 1000));
    read();
    const id = window.setInterval(read, 2000);
    return () => window.clearInterval(id);
  }, []);
  if (delayMs < 100) return null;
  return (
    <p className="mt-3 rounded-lg bg-warning/10 p-3 text-xs text-parchment/80">
      Your audio has about {delayMs} ms of delay — usually Bluetooth. Scores still work because the delay is
      subtracted, but for the most accurate timing use the phone speaker or wired earphones, and run Calibration
      again whenever you switch.
    </p>
  );
}
