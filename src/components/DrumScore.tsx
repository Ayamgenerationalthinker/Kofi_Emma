// A lesson's pattern as a drummer reads it: one row per instrument (cymbals
// on top, kick at the bottom), counted in beats, played on the recorded kit.
// Tap an instrument's name to mute it — that's how you build a groove one
// limb at a time, or drop the snare out and play it yourself.

import { useEffect, useMemo, useState } from "react";
import { Play, Square, Minus, Plus } from "lucide-react";
import { KitPatternPlayer } from "../audio/KitPatternPlayer";
import { buildLessonPlayback } from "../data/lessonScores";
import type { CurriculumExercise } from "../data/curriculum";
import type { KitVoice } from "../data/rudimentMethod";

export const KIT_VOICE_NAME: Record<KitVoice, string> = {
  crash: "Crash",
  ride: "Ride",
  rideBell: "Ride bell",
  hihat: "Hi-hat",
  hihatOpen: "Open hi-hat",
  tomHigh: "High tom",
  tomMid: "Mid tom",
  snare: "Snare",
  crossStick: "Cross-stick",
  tomLow: "Floor tom",
  kick: "Bass drum",
  hihatPedal: "Hi-hat foot",
};

const MARK: Record<string, string> = { x: "●", X: "●", g: "(●)", o: "○", f: "●", F: "●", d: "●", D: "●", b: "●●", B: "●●" };
const GRACE: Record<string, string> = { f: "♪", F: "♪", d: "♫", D: "♫" };

function countLabel(stepInBeat: number, beat: number, notesPerBeat: number): string {
  if (stepInBeat === 0) return String(beat + 1);
  if (notesPerBeat === 2) return "&";
  if (notesPerBeat === 4) return ["", "e", "&", "a"][stepInBeat];
  if (notesPerBeat === 3) return ["", "trip", "let"][stepInBeat];
  return "";
}

export function DrumScore({
  exercise,
  bpm,
  minBpm,
  maxBpm,
  onBpmChange,
  onPlayingChange,
}: {
  exercise: CurriculumExercise;
  bpm: number;
  minBpm: number;
  maxBpm: number;
  onBpmChange: (bpm: number) => void;
  onPlayingChange?: (playing: boolean) => void;
}) {
  const playback = useMemo(() => buildLessonPlayback(exercise), [exercise]);
  const [player] = useState(() => new KitPatternPlayer());
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState(-2);
  const [muted, setMuted] = useState<Set<KitVoice>>(new Set());
  const [drums, setDrums] = useState(true);
  const [click, setClick] = useState(true);

  useEffect(() => {
    const off = player.onStep(setActive);
    return () => {
      off();
      player.dispose();
    };
  }, [player]);

  useEffect(() => player.setBpm(bpm), [player, bpm]);
  useEffect(() => player.setMuted(muted), [player, muted]);
  useEffect(() => player.setDemo(drums), [player, drums]);
  useEffect(() => player.setClick(click), [player, click]);

  async function toggle() {
    if (playing) {
      player.stop();
      setPlaying(false);
      setActive(-2);
      onPlayingChange?.(false);
      return;
    }
    setPlaying(true);
    onPlayingChange?.(true);
    await player.start(playback.slots, {
      bpm,
      notesPerBeat: playback.notesPerBeat,
      beatsPerBar: playback.beatsPerBar,
      click,
      demo: drums,
      countInBeats: playback.beatsPerBar,
    });
    player.setMuted(muted);
  }

  function toggleMute(voice: KitVoice) {
    setMuted((prev) => {
      const next = new Set(prev);
      if (next.has(voice)) next.delete(voice);
      else next.add(voice);
      return next;
    });
  }

  const { notesPerBeat, beatsPerBar } = playback;
  const length = playback.slots.length;
  const barLen = notesPerBeat * beatsPerBar;
  const bars: number[][] = [];
  for (let start = 0; start < length; start += barLen) {
    bars.push(Array.from({ length: Math.min(barLen, length - start) }, (_, i) => start + i));
  }
  const showSticking = playback.sticking?.some((t) => t === "R" || t === "L" || t === "K") ?? false;
  const cell = length / bars.length > 16 ? "w-[18px]" : "w-[24px]";

  return (
    <div>
      {playback.note && <p className="mb-3 text-sm text-parchment/70">{playback.note}</p>}

      <div className="space-y-4">
        {bars.map((steps, b) => (
          <div key={b} className="overflow-x-auto pb-1">
            {bars.length > 1 && <p className="mb-1 text-xs text-parchment/45">Bar {b + 1}</p>}
            <table className="border-separate border-spacing-0" aria-label={`Drum score, bar ${b + 1}`}>
              <thead>
                <tr>
                  <th className="w-[96px]" />
                  {steps.map((i) => {
                    const local = i % barLen;
                    const beat = Math.floor(local / notesPerBeat);
                    const sub = local % notesPerBeat;
                    return (
                      <th
                        key={i}
                        className={[
                          cell,
                          "pb-1 text-center text-[11px] font-semibold",
                          sub === 0 ? "text-parchment/70" : "text-parchment/35",
                          sub === 0 && local > 0 ? "border-l border-charcoal-700" : "",
                        ].join(" ")}
                      >
                        {countLabel(sub, beat, notesPerBeat)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {playback.lines.map((line) => {
                  const isMuted = muted.has(line.voice);
                  return (
                    <tr key={line.voice}>
                      <th scope="row" className="pr-2 text-left">
                        <button
                          type="button"
                          onClick={() => toggleMute(line.voice)}
                          aria-pressed={!isMuted}
                          title={isMuted ? "Unmute" : "Mute"}
                          className={[
                            "w-full rounded-md px-1.5 py-1 text-left text-xs font-semibold transition-colors",
                            isMuted ? "text-parchment/30 line-through" : "text-parchment/85 hover:bg-charcoal-800",
                          ].join(" ")}
                        >
                          {KIT_VOICE_NAME[line.voice]}
                        </button>
                      </th>
                      {steps.map((i) => {
                        const c = line.hits[i] ?? ".";
                        const local = i % barLen;
                        const on = c !== ".";
                        return (
                          <td
                            key={i}
                            className={[
                              cell,
                              "h-7 border-t border-charcoal-800 text-center align-middle leading-none",
                              local % notesPerBeat === 0 && local > 0 ? "border-l border-l-charcoal-700" : "",
                              i === active ? "bg-gold-500/25" : "",
                            ].join(" ")}
                          >
                            {on && (
                              <span
                                className={[
                                  "inline-block",
                                  c === "g" || c === "b" || c === "B" ? "text-[9px]" : "text-[13px]",
                                  isMuted ? "text-parchment/20" : c === "X" || c === "F" || c === "D" || c === "B" ? "text-gold-400" : "text-parchment",
                                ].join(" ")}
                              >
                                {GRACE[c] && <span className="mr-px align-top text-[8px] text-parchment/60">{GRACE[c]}</span>}
                                {MARK[c]}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                {showSticking && (
                  <tr>
                    <th scope="row" className="pr-2 pt-1 text-left text-xs font-semibold text-parchment/50">
                      Hands
                    </th>
                    {steps.map((i) => {
                      const t = playback.sticking?.[i] ?? ".";
                      return (
                        <td
                          key={i}
                          className={[
                            cell,
                            "pt-1 text-center font-display text-xs font-bold",
                            t === "K" ? "text-info" : "text-parchment/80",
                            i === active ? "bg-gold-500/25" : "",
                          ].join(" ")}
                        >
                          {t === "R" || t === "L" || t === "K" ? t : ""}
                        </td>
                      );
                    })}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <ScoreKey lines={playback.lines} sticking={showSticking ? playback.sticking : null} />

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          className={[
            "flex min-h-[48px] min-w-[150px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-colors",
            playing ? "bg-charcoal-800 text-parchment" : "bg-gold-500 text-charcoal-950 hover:bg-gold-400",
          ].join(" ")}
        >
          {playing ? <Square className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          {playing ? "Stop" : "Play"}
        </button>

        <div className="flex items-center gap-1 rounded-xl bg-charcoal-800/70 p-1">
          <button
            type="button"
            aria-label="Slower"
            onClick={() => onBpmChange(Math.max(minBpm, bpm - 5))}
            className="rounded-lg p-2 text-parchment/70 hover:bg-charcoal-700"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="min-w-[70px] text-center text-sm font-bold tabular-nums">{bpm} BPM</span>
          <button
            type="button"
            aria-label="Faster"
            onClick={() => onBpmChange(Math.min(maxBpm, bpm + 5))}
            className="rounded-lg p-2 text-parchment/70 hover:bg-charcoal-700"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <label className="flex items-center gap-2 text-sm text-parchment/75">
          <input type="checkbox" checked={drums} onChange={(e) => setDrums(e.target.checked)} className="accent-gold-500" />
          Drums
        </label>
        <label className="flex items-center gap-2 text-sm text-parchment/75">
          <input type="checkbox" checked={click} onChange={(e) => setClick(e.target.checked)} className="accent-gold-500" />
          Click
        </label>
      </div>
      <p className="mt-2 text-xs text-parchment/45">
        {active === -1 ? "Count-in…" : "Listen first with the drums on. Then switch the drums off and play it yourself with the click."}
      </p>
    </div>
  );
}

/** Explains only the marks this lesson actually uses, in plain words. */
function ScoreKey({ lines, sticking }: { lines: { hits: string }[]; sticking: string[] | null }) {
  const all = lines.map((l) => l.hits).join("");
  const has = (re: RegExp) => re.test(all);
  const parts: string[] = ["● = hit the drum", "Gold = play it louder"];
  if (has(/g/)) parts.push("(●) = very soft note");
  if (has(/o/)) parts.push("○ = open hi-hat");
  if (has(/[fF]/)) parts.push("♪ = flam (two sticks almost together)");
  if (has(/[dD]/)) parts.push("♫ = drag (two quick soft notes first)");
  if (has(/[bB]/)) parts.push("●● = two quick notes, same hand");
  if (sticking?.some((t) => t === "R" || t === "L")) parts.push("R = right hand, L = left hand");
  if (sticking?.includes("K")) parts.push("K = bass drum (right foot)");
  return (
    <p className="mt-2 text-xs leading-relaxed text-parchment/55">
      {parts.join(". ")}. Tap a drum's name to mute it.
    </p>
  );
}
