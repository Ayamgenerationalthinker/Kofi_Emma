import { useEffect, useMemo, useState } from "react";
import { useMetronome } from "../hooks/useMetronome";
import { buildMeterSteps } from "../audio/PatternScheduler";
import {
  getMeterDefinition,
  formatCountLabel,
  engineSubdivisionFor,
  isSimpleMeter,
  COMPOUND_GROUPING_OPTIONS,
  type TimeSignature,
  type Subdivision,
} from "../audio/meter";
import type { MetronomeSound } from "../audio/MetronomeEngine";
import { MetronomeControls } from "../components/MetronomeControls";
import { BeatIndicator } from "../components/BeatIndicator";
import { getMetronomePreferences, updateMetronomePreferences } from "../services/settingsService";

const TIME_SIGNATURES: { value: TimeSignature; description: string }[] = [
  { value: "4/4", description: "Praise, highlife, gospel" },
  { value: "3/4", description: "Waltz, some hymns" },
  { value: "6/8", description: "West African compound feel" },
  { value: "12/8", description: "Slow worship, gospel ballads" },
  { value: "7/8", description: "Odd meter" },
];

const SUBDIVISIONS: { value: Subdivision; label: string }[] = [
  { value: "quarter", label: "1" },
  { value: "eighth", label: "2" },
  { value: "triplet", label: "3" },
  { value: "16th", label: "4" },
];

const SOUNDS: { value: MetronomeSound; label: string }[] = [
  { value: "click", label: "Click" },
  { value: "hihat", label: "Kick + hi-hat" },
  { value: "rim", label: "Rim click" },
];

interface Preset {
  name: string;
  bpm: number;
  timeSignature: TimeSignature;
  grouping?: number[];
}

// Loadable starting points (same tempos the lessons use); adjust freely after.
// In 6/8 and 12/8 the BPM is the dotted quarter; in 7/8 it is the eighth note.
const PRESETS: Preset[] = [
  { name: "Fast praise", bpm: 140, timeSignature: "4/4" },
  { name: "Highlife", bpm: 105, timeSignature: "4/4" },
  { name: "West African 6/8", bpm: 100, timeSignature: "6/8" },
  { name: "12/8 worship", bpm: 60, timeSignature: "12/8" },
  { name: "7/8 (2+2+3)", bpm: 160, timeSignature: "7/8", grouping: [2, 2, 3] },
];

// A fully meter-aware standalone metronome: 4/4, 6/8, 12/8, and 7/8 (with
// selectable grouping), a crisp beat-1 ping distinct from softer clicks,
// tap tempo, and presets — independent of any curriculum exercise. Every
// setting is restored from LocalStorage on return visits.
export function Metronome() {
  const initial = useMemo(() => getMetronomePreferences(), []);

  const [timeSignature, setTimeSignature] = useState<TimeSignature>(initial.timeSignature);
  const [subdivision, setSubdivision] = useState<Subdivision>(initial.subdivision);
  const [grouping, setGrouping] = useState<number[] | undefined>(initial.grouping ?? undefined);
  const [accentOn, setAccentOn] = useState(initial.accentOn);
  const [sound, setSound] = useState<MetronomeSound>(initial.sound ?? "click");

  const isCompound = !isSimpleMeter(timeSignature);
  // 6/8, 12/8 and 7/8 always click every eighth note; the subdivision picker is for 4/4 and 3/4.
  const effectiveSubdivision: Subdivision = isCompound ? "eighth" : subdivision;

  const meter = useMemo(() => getMeterDefinition(timeSignature, grouping), [timeSignature, grouping]);
  const rawSteps = useMemo(() => buildMeterSteps(timeSignature, effectiveSubdivision, grouping), [timeSignature, effectiveSubdivision, grouping]);
  const steps = useMemo(
    // Accent off: beat 1 sounds like the other beats; beats still stand out from subdivisions.
    () => (accentOn ? rawSteps : rawSteps.map((s) => (s.clickType === "PRIMARY" ? { ...s, clickType: "SECONDARY" as const } : s))),
    [rawSteps, accentOn]
  );
  const countLabel = useMemo(() => formatCountLabel(meter, effectiveSubdivision), [meter, effectiveSubdivision]);

  const metronome = useMetronome({
    steps,
    subdivision: engineSubdivisionFor(timeSignature, effectiveSubdivision),
    initialBpm: initial.bpm,
    initialVolume: initial.volume,
    sound,
  });

  useEffect(() => {
    updateMetronomePreferences({
      bpm: metronome.bpm,
      timeSignature,
      subdivision,
      grouping: grouping ?? null,
      accentOn,
      volume: metronome.volume,
      sound,
    });
  }, [metronome.bpm, metronome.volume, timeSignature, subdivision, grouping, accentOn, sound]);

  function loadPreset(preset: Preset) {
    metronome.setBpm(preset.bpm);
    setTimeSignature(preset.timeSignature);
    setGrouping(preset.grouping);
  }

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <h1 className="text-2xl font-black">Metronome</h1>

      <div className="space-y-2 text-center">
        <p className="text-sm text-parchment/60">Count: {countLabel}</p>
        <p className="text-xs text-parchment/45">
          BPM = beats per minute (the speed)
          {timeSignature === "6/8" || timeSignature === "12/8" ? ". In 6/8 and 12/8, one beat is a group of three." : ""}
          {timeSignature === "7/8" ? ". In 7/8, each click is one beat." : ""}
        </p>
        <BeatIndicator meter={meter} subdivision={effectiveSubdivision} currentStepIndex={metronome.currentStepIndex} />
      </div>

      <MetronomeControls
        bpm={metronome.bpm}
        minBpm={metronome.minBpm}
        maxBpm={metronome.maxBpm}
        setBpm={metronome.setBpm}
        isRunning={metronome.isRunning}
        onToggle={metronome.toggle}
        volume={metronome.volume}
        setVolume={metronome.setVolume}
        onTap={metronome.tapTempo}
        tapDetectedBpm={metronome.tapDetectedBpm}
        onAcceptTap={metronome.acceptTapTempo}
        accentOn={accentOn}
        onToggleAccent={() => setAccentOn((v) => !v)}
        large
      />

      <h2 className="border-t border-charcoal-800 pt-6 text-center text-lg font-bold">Options</h2>

      <div>
        <h2 className="mb-2 text-center text-sm font-semibold text-parchment/60">Quick settings</h2>
        <div className="flex flex-wrap justify-center gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => loadPreset(preset)}
              className="rounded-full border border-charcoal-600 px-3 py-1.5 text-xs font-medium text-parchment/70 hover:border-gold-500 hover:text-gold-300"
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-2 text-center text-sm font-semibold text-parchment/60">Time signature</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TIME_SIGNATURES.map((ts) => (
            <button
              key={ts.value}
              type="button"
              onClick={() => {
                // Keep the eighth-note pulse the same speed when the BPM unit changes
                // (quarter in 4/4, dotted quarter in 6/8, eighth in 7/8).
                const eighthsPerBeat = (t: TimeSignature) => (isSimpleMeter(t) ? 2 : t === "7/8" ? 1 : 3);
                if (ts.value !== timeSignature) {
                  metronome.setBpm(Math.round((metronome.bpm * eighthsPerBeat(timeSignature)) / eighthsPerBeat(ts.value)));
                }
                setTimeSignature(ts.value);
                setGrouping(undefined);
              }}
              aria-pressed={timeSignature === ts.value}
              className={[
                "flex flex-col items-center rounded-md border px-2 py-2",
                timeSignature === ts.value ? "border-gold-500 bg-gold-500/10 text-gold-300" : "border-charcoal-600 text-parchment/70",
              ].join(" ")}
            >
              <span className="text-sm font-bold">{ts.value}</span>
              <span className="text-[10px] text-parchment/50">{ts.description}</span>
            </button>
          ))}
        </div>
      </div>

      {timeSignature === "7/8" && (
        <div>
          <h2 className="mb-2 text-center text-sm font-semibold text-parchment/60">Grouping</h2>
          <p className="mb-2 text-center text-xs text-parchment/50">7/8 can be grouped differently — no single grouping is universally correct.</p>
          <div className="flex flex-wrap justify-center gap-2">
            {COMPOUND_GROUPING_OPTIONS["7/8"].map((g) => {
              const label = g.join("+");
              const isActive = (grouping ?? COMPOUND_GROUPING_OPTIONS["7/8"][0]).join("+") === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setGrouping(g)}
                  aria-pressed={isActive}
                  className={[
                    "rounded-md border px-3 py-1.5 text-sm",
                    isActive ? "border-gold-500 bg-gold-500/10 text-gold-300" : "border-charcoal-600 text-parchment/70",
                  ].join(" ")}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!isCompound && (
        <div>
          <h2 className="mb-2 text-center text-sm font-semibold text-parchment/60">Clicks per beat</h2>
          <div className="flex flex-wrap justify-center gap-2">
            {SUBDIVISIONS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setSubdivision(s.value)}
                aria-pressed={subdivision === s.value}
                className={[
                  "rounded-md border px-3 py-1.5 text-sm",
                  subdivision === s.value ? "border-gold-500 bg-gold-500/10 text-gold-300" : "border-charcoal-600 text-parchment/70",
                ].join(" ")}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 className="mb-2 text-center text-sm font-semibold text-parchment/60">Sound</h2>
        <div className="flex flex-wrap justify-center gap-2">
          {SOUNDS.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setSound(s.value)}
              aria-pressed={sound === s.value}
              className={[
                "rounded-md border px-3 py-1.5 text-sm",
                sound === s.value ? "border-gold-500 bg-gold-500/10 text-gold-300" : "border-charcoal-600 text-parchment/70",
              ].join(" ")}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

    </div>
  );
}
