import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Mic, Minus, Play, Plus, Square } from "lucide-react";
import { KitPatternPlayer } from "../../audio/KitPatternPlayer";
import {
  buildRudimentMethod,
  type KitVoice,
  type MethodExercise,
  type MethodStep,
  type PlaySlot,
} from "../../data/rudimentMethod";
import type { RudimentDefinition } from "../../data/rudiments";
import { useLocalDbVersion } from "../../hooks/useLocalDb";
import {
  getMethodProgress,
  getRudimentMethodRecord,
  recordMethodPractice,
  setStepLearned,
} from "../../services/rudimentMethodService";

const VOICE_LABEL: Record<KitVoice, string> = {
  snare: "SN",
  crossStick: "XS",
  hihatOpen: "HO",
  hihatPedal: "HP",
  rideBell: "BL",
  hihat: "HH",
  ride: "RD",
  kick: "BD",
  crash: "CR",
  tomHigh: "T1",
  tomMid: "T2",
  tomLow: "FT",
};

const VOICE_NAME: Record<KitVoice, string> = {
  snare: "snare",
  crossStick: "cross-stick",
  hihatOpen: "open hi-hat",
  hihatPedal: "hi-hat pedal",
  rideBell: "ride bell",
  hihat: "hi-hat",
  ride: "ride",
  kick: "bass drum",
  crash: "crash",
  tomHigh: "high tom",
  tomMid: "middle tom",
  tomLow: "floor tom",
};

interface Props {
  rudiment: RudimentDefinition;
  /** Called with seconds practised when a take stops, so the page can log the session. */
  onPracticeSeconds?: (seconds: number) => void;
  /** Called before a method exercise starts playing, so the page can stop its own player. */
  onBeforePlay?: () => void;
}

const STOP_EVENT = "abele:stop-rudiment-method";

/** Stops whatever the method is playing — call when another player on the page starts. */
export function stopRudimentMethod(): void {
  window.dispatchEvent(new Event(STOP_EVENT));
}

export function RudimentMethod({ rudiment, onPracticeSeconds, onBeforePlay }: Props) {
  useLocalDbVersion();
  const steps = useMemo(() => buildRudimentMethod(rudiment), [rudiment]);
  const progress = getMethodProgress(rudiment.id);
  const record = getRudimentMethodRecord(rudiment.id);
  const [openStep, setOpenStep] = useState<string | null>(() => progress.nextStepId ?? steps[0].id);

  const [player] = useState(() => new KitPatternPlayer());
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState(-1);
  const [bpmById, setBpmById] = useState<Record<string, number>>({});
  const [clickOn, setClickOn] = useState(true);
  const session = useRef<{ id: string; bpm: number; startedAt: number } | null>(null);
  // Latest callbacks in refs, so effects below don't re-run when the parent re-renders.
  const onSecondsRef = useRef(onPracticeSeconds);
  const onBeforePlayRef = useRef(onBeforePlay);
  useEffect(() => {
    onSecondsRef.current = onPracticeSeconds;
    onBeforePlayRef.current = onBeforePlay;
  });

  useEffect(() => {
    const off = player.onStep(setActiveSlot);
    return () => {
      off();
      player.dispose();
    };
  }, [player]);

  const bpmFor = (ex: MethodExercise) => bpmById[ex.id] ?? ex.startBpm;

  const finishTake = useCallback(() => {
    const s = session.current;
    if (!s) return;
    const seconds = (Date.now() - s.startedAt) / 1000;
    recordMethodPractice(rudiment.id, s.id, s.bpm, seconds);
    onSecondsRef.current?.(Math.round(seconds));
    session.current = null;
  }, [rudiment.id]);

  // Credit practice if the player leaves the page mid-take.
  useEffect(() => () => finishTake(), [finishTake]);

  const stop = useCallback(() => {
    player.stop();
    finishTake();
    setPlayingId(null);
    setActiveSlot(-1);
  }, [finishTake, player]);

  useEffect(() => {
    window.addEventListener(STOP_EVENT, stop);
    return () => window.removeEventListener(STOP_EVENT, stop);
  }, [stop]);

  const play = async (ex: MethodExercise) => {
    stop();
    onBeforePlayRef.current?.();
    const bpm = bpmFor(ex);
    session.current = { id: ex.id, bpm, startedAt: Date.now() };
    setPlayingId(ex.id);
    await player.start(ex.slots, { bpm, notesPerBeat: ex.notesPerBeat, beatsPerBar: ex.beatsPerBar, click: clickOn });
  };

  const changeBpm = (ex: MethodExercise, next: number) => {
    const bpm = Math.max(40, Math.min(180, next));
    setBpmById((m) => ({ ...m, [ex.id]: bpm }));
    if (playingId === ex.id) {
      player.setBpm(bpm);
      if (session.current) session.current.bpm = Math.max(session.current.bpm, bpm);
    }
  };

  const toggleClick = () => {
    setClickOn((c) => {
      player.setClick(!c);
      return !c;
    });
  };

  return (
    <section aria-labelledby="method-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="method-title" className="text-2xl font-bold text-parchment">
            The method
          </h2>
          <p className="mt-1 max-w-xl text-sm text-parchment/60">
            How a teacher takes {rudiment.name.toLowerCase()} from a sticking to something you play in church. Work through
            the steps in order; mark each one learned when you can play it cleanly at the goal tempo.
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-bold text-parchment">
            {progress.learned}/{progress.total}
          </p>
          <p className="text-xs text-parchment/50">steps learned</p>
        </div>
      </div>

      <ol className="relative">
        <span
          aria-hidden="true"
          className="absolute bottom-6 left-[19px] top-6 w-0.5 rounded-full bg-gradient-to-b from-gold-500/60 via-charcoal-700 to-charcoal-800"
        />
        {steps.map((step, i) => {
          const learned = !!record.completedSteps[step.id];
          const isNext = progress.nextStepId === step.id;
          const isOpen = openStep === step.id;
          return (
            <li key={step.id} className="relative flex gap-4 pb-4 last:pb-0">
              <span
                aria-hidden="true"
                className={[
                  "relative z-10 mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-base font-bold",
                  learned
                    ? "bg-success text-charcoal-950"
                    : isNext
                      ? "bg-gradient-to-br from-gold-400 to-ember-500 text-charcoal-950 shadow-[0_0_24px_rgb(var(--c-gold-500)/0.55)]"
                      : "bg-charcoal-800 text-parchment/60",
                ].join(" ")}
              >
                {learned ? <Check className="h-5 w-5" /> : i + 1}
              </span>

              <div className={`min-w-0 flex-1 ${isOpen ? "panel p-4 md:p-5" : "py-1"}`}>
                <button
                  type="button"
                  onClick={() => setOpenStep(isOpen ? null : step.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <div>
                    <p className={`text-xs font-semibold ${isNext ? "text-gold-300" : "text-parchment/40"}`}>
                      Step {i + 1}
                      {isNext && " · up next"}
                      {learned && " · learned"}
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-bold leading-snug text-parchment">{step.title}</h3>
                    {!isOpen && (
                      <p className="mt-0.5 text-sm text-parchment/45">
                        {step.exercises.length} {step.exercises.length === 1 ? "exercise" : "exercises"}
                      </p>
                    )}
                  </div>
                  <ChevronDown className={`mt-1 h-5 w-5 shrink-0 text-parchment/40 transition ${isOpen ? "rotate-180 text-gold-400" : ""}`} />
                </button>

                {isOpen && (
                  <StepBody
                    step={step}
                    learned={learned}
                    bestBpm={record.bestBpm}
                    playingId={playingId}
                    activeSlot={activeSlot}
                    clickOn={clickOn}
                    bpmFor={bpmFor}
                    onPlay={play}
                    onStop={stop}
                    onBpm={changeBpm}
                    onToggleClick={toggleClick}
                    onLearned={(v) => {
                      setStepLearned(rudiment.id, step.id, v);
                      if (v) {
                        const nextIndex = steps.findIndex((s) => s.id === step.id) + 1;
                        setOpenStep(steps[nextIndex]?.id ?? null);
                      }
                    }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StepBody({
  step,
  learned,
  bestBpm,
  playingId,
  activeSlot,
  clickOn,
  bpmFor,
  onPlay,
  onStop,
  onBpm,
  onToggleClick,
  onLearned,
}: {
  step: MethodStep;
  learned: boolean;
  bestBpm: Record<string, number>;
  playingId: string | null;
  activeSlot: number;
  clickOn: boolean;
  bpmFor: (ex: MethodExercise) => number;
  onPlay: (ex: MethodExercise) => void;
  onStop: () => void;
  onBpm: (ex: MethodExercise, bpm: number) => void;
  onToggleClick: () => void;
  onLearned: (learned: boolean) => void;
}) {
  return (
    <div className="mt-4 space-y-4">
      <blockquote className="border-l-2 border-gold-500/60 pl-3 text-sm leading-relaxed text-parchment/80">{step.teacherNote}</blockquote>
      <p className="text-sm text-parchment/60">
        <span className="font-semibold text-parchment/85">Listen for: </span>
        {step.listenFor}
      </p>

      <div className="space-y-3">
        {step.exercises.map((ex) => (
          <ExerciseCard
            key={ex.id}
            ex={ex}
            bpm={bpmFor(ex)}
            best={bestBpm[ex.id]}
            playing={playingId === ex.id}
            activeSlot={playingId === ex.id ? activeSlot : -2}
            clickOn={clickOn}
            onPlay={() => onPlay(ex)}
            onStop={onStop}
            onBpm={(v) => onBpm(ex, v)}
            onToggleClick={onToggleClick}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => onLearned(!learned)}
        className={learned ? "btn-quiet w-full" : "btn-stage w-full"}
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        {learned ? "Learned — mark as not yet" : "I can play this step cleanly"}
      </button>
    </div>
  );
}

function ExerciseCard({
  ex,
  bpm,
  best,
  playing,
  activeSlot,
  clickOn,
  onPlay,
  onStop,
  onBpm,
  onToggleClick,
}: {
  ex: MethodExercise;
  bpm: number;
  best?: number;
  playing: boolean;
  activeSlot: number;
  clickOn: boolean;
  onPlay: () => void;
  onStop: () => void;
  onBpm: (bpm: number) => void;
  onToggleClick: () => void;
}) {
  const reachedGoal = (best ?? 0) >= ex.targetBpm;
  return (
    <article className={`panel-raised p-4 ${playing ? "shadow-[inset_0_0_0_1px_rgb(var(--c-gold-500)/0.5)]" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-semibold text-parchment">{ex.title}</h4>
          <p className="mt-0.5 text-sm text-parchment/55">{ex.detail}</p>
        </div>
        <button
          type="button"
          onClick={playing ? onStop : onPlay}
          aria-label={playing ? `Stop ${ex.title}` : `Play ${ex.title}`}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
            playing ? "bg-parchment text-charcoal-950" : "bg-gradient-to-br from-gold-400 to-ember-500 text-charcoal-950"
          }`}
        >
          {playing ? <Square className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
        </button>
      </div>

      <Notation slots={ex.slots} notesPerBeat={ex.notesPerBeat} activeSlot={activeSlot} />

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label="Slower" onClick={() => onBpm(bpm - 4)} className="rounded-full bg-charcoal-700 p-1.5 hover:bg-charcoal-600">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[64px] text-center font-display text-lg font-bold text-parchment">{bpm} BPM</span>
          <button type="button" aria-label="Faster" onClick={() => onBpm(bpm + 4)} className="rounded-full bg-charcoal-700 p-1.5 hover:bg-charcoal-600">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <span className="text-parchment/50">
          Start {ex.startBpm} · goal{" "}
          <button type="button" onClick={() => onBpm(ex.targetBpm)} className="font-semibold text-gold-300 underline-offset-2 hover:underline">
            {ex.targetBpm}
          </button>
        </span>
        {best ? (
          <span className={reachedGoal ? "font-semibold text-success" : "text-parchment/50"}>
            Best {best}
            {reachedGoal ? " · goal reached" : ""}
          </span>
        ) : null}
        <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-parchment/60">
          <input type="checkbox" checked={clickOn} onChange={onToggleClick} className="accent-gold-500" />
          Click
        </label>
      </div>

      {ex.timingCheck && ex.notesPerBeat <= 4 && (
        <Link
          to={`/timing-coach?bpm=${bpm}&notes=${ex.notesPerBeat}`}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ember-400 hover:text-ember-500"
        >
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          Check your timing on this with the mic
        </Link>
      )}
    </article>
  );
}

/** Sticking + kit notation: one box per note, grouped by beat. */
function Notation({ slots, notesPerBeat, activeSlot }: { slots: PlaySlot[]; notesPerBeat: number; activeSlot: number }) {
  const beats: PlaySlot[][] = [];
  for (let i = 0; i < slots.length; i += notesPerBeat) beats.push(slots.slice(i, i + notesPerBeat));
  const showVoices = slots.some((s) => s.hits.some((h) => h.voice !== "snare"));
  return (
    <div className="mt-3 overflow-x-auto pb-1" role="img" aria-label={describeSlots(slots)}>
      <div className="flex flex-wrap gap-x-1.5 gap-y-1.5">
        {beats.map((beat, b) => (
          <div key={b} className="flex rounded-lg bg-charcoal-950/50 p-0.5">
            {beat.map((slot, j) => {
              const index = b * notesPerBeat + j;
              const active = index === activeSlot;
              const loud = slot.accent;
              return (
                <div
                  key={j}
                  className={[
                    "flex w-[22px] flex-col items-center rounded-md py-1 transition-colors duration-75",
                    active ? "bg-gold-500/40" : "",
                  ].join(" ")}
                >
                  <span className="h-2.5 text-[9px] leading-none text-ember-400">
                    {slot.ornament === "flam" ? "fl" : slot.ornament === "drag" ? "dr" : loud ? ">" : ""}
                  </span>
                  <span
                    className={`font-display text-sm font-bold leading-tight ${
                      slot.limb === "K" ? "text-info" : slot.fromRudiment ? (loud ? "text-gold-300" : "text-parchment") : "text-parchment/25"
                    }`}
                  >
                    {slot.limb ?? "·"}
                  </span>
                  {showVoices && (
                    <span className="mt-0.5 flex flex-col items-center text-[8px] font-semibold leading-tight text-parchment/45">
                      {slot.hits.map((h) => (
                        <span key={h.voice}>{VOICE_LABEL[h.voice]}</span>
                      ))}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {showVoices && (
        <p className="mt-1.5 text-[10px] text-parchment/35">
          HH hi-hat · SN snare · BD bass drum · T1 high tom · T2 middle tom · FT floor tom · CR crash · RD ride · K = foot
        </p>
      )}
    </div>
  );
}

function describeSlots(slots: PlaySlot[]): string {
  const parts = slots.slice(0, 16).map((s) => {
    const limb = s.limb === "K" ? "foot" : s.limb ?? "time";
    const where = s.hits.map((h) => VOICE_NAME[h.voice]).join(" and ") || "rest";
    return `${limb}${s.accent ? " accented" : ""} on ${where}`;
  });
  return `Pattern: ${parts.join(", ")}${slots.length > 16 ? ", and so on" : ""}.`;
}
