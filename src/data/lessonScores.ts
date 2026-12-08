// What every curriculum lesson actually SOUNDS like, played on the recorded kit.
//
// Two sources, in this order:
//  1. LESSON_SCORES — full multi-instrument scores for groove, fill and style
//     lessons, written from each lesson's own description/orchestration in
//     src/data/curriculum.ts (e.g. "hi-hat 8ths, snare 2 & 4, kick 1 & 3").
//     A real groove is several limbs at once; the curriculum's one-line
//     `stickingPattern` can't express that, so these scores do.
//  2. Everything else (hand technique, rudiments, kit tours) is built from the
//     lesson's `stickingPattern`, playing each token on the drum named by that
//     lesson's own `orchestration` text — so "K" is a kick, "RD" a ride, and a
//     lesson that says "HH = Bass Drum Left Foot" gets a bass drum.
//
// Score syntax: one string per instrument, one character per grid step.
//   "."  rest          "x"  normal hit     "X"  accent
//   "g"  ghost note    "o"  open hi-hat    "f"/"F"  flam / accented flam (snare)
//   "d"/"D"  drag / accented drag    "b"/"B"  bounced double (two 32nds)
//
// Lessons on a named rudiment ("Flam Accent (PAS #21)") play that rudiment
// exactly as the Rudiments section does, grace notes included, from
// src/data/rudiments.ts, instead of the lesson's simplified sticking line.

import type { CurriculumExercise } from "./curriculum";
import { buildRudimentMethod, type KitHit, type KitVoice, type PlaySlot } from "./rudimentMethod";
import { getRudimentByNumber } from "./rudiments";

export interface ScoreLine {
  voice: KitVoice;
  hits: string;
}

export interface LessonScore {
  lines: ScoreLine[];
  /** Overrides the bar length, e.g. 4 dotted-quarter pulses for a 12/8 feel. */
  beatsPerBar?: number;
  /** Optional sticking/foot row, one token per step ("." = none). */
  sticking?: string;
  /** Shown above the grid — how to practise this score. */
  note?: string;
}

export interface LessonPlayback {
  slots: PlaySlot[];
  /** Rows to draw, top (cymbals) to bottom (kick), with the hits per step. */
  lines: ScoreLine[];
  sticking: string[] | null;
  notesPerBeat: number;
  beatsPerBar: number;
  note?: string;
  /** True when this lesson has a hand-written multi-instrument score. */
  scored: boolean;
}

const rep = (s: string, n: number) => s.repeat(n);
const dots = (n: number) => ".".repeat(n);

// ---------------------------------------------------------------------------
// Hand-written scores (16th-note lessons: 16 steps per bar, 8th: 8, quarter: 4)
// ---------------------------------------------------------------------------

const GROOVE_16_BAR = {
  hihat: "x.x.x.x.x.x.x.x.",
  snare: "....X.......X...",
  kick: "x.......x.......",
};

export const LESSON_SCORES: Record<string, LessonScore> = {
  // Paradiddle groove: RH hi-hat, LH ghost notes, LH backbeat on 2 & 4, kick 1 & 3.
  "S6-E01": {
    sticking: "R L R R L R L L R L R R L R L L",
    lines: [
      { voice: "hihat", hits: "x.xx.x..x.xx.x.." },
      { voice: "snare", hits: ".g..X.gg.g..X.gg" },
      { voice: "kick", hits: "x.......x......." },
    ],
  },
  // Doubles down the toms: 2 snare, 2 high, 2 mid, 2 floor; foot keeps quarters on the hi-hat.
  "S6-E02": {
    sticking: "R R L L R R L L R R L L R R L L",
    lines: [
      { voice: "snare", hits: "xx......xx......" },
      { voice: "tomHigh", hits: "..xx......xx...." },
      { voice: "tomMid", hits: "....xx......xx.." },
      { voice: "tomLow", hits: "......xx......xx" },
      { voice: "hihatPedal", hits: "x...x...x...x..." },
    ],
  },
  // Crash + kick on 1 and 3, flammed snare accents on 2 and 4.
  "S6-E03": {
    lines: [
      { voice: "crash", hits: "x.x." },
      { voice: "snare", hits: ".F.F" },
      { voice: "kick", hits: "x.x." },
    ],
  },
  // Ghost-note pocket: 8ths on the hats, backbeat 2 & 4, ghosts on the "a"s and "e"s.
  "S6-E04": {
    lines: [
      { voice: "hihat", hits: "x.x.x.x.x.x.x.x." },
      { voice: "snare", hits: "...gX..g.g..X..g" },
      { voice: "kick", hits: "x.......x.x....." },
    ],
    note: "Ghost notes from about 2 cm. If you can hear them over the hi-hat, they're too loud.",
  },
  // Linear R L K K: first half on the snare, second half on the toms.
  "S6-E05": {
    sticking: "R L K K R L K K R L K K R L K K",
    lines: [
      { voice: "tomHigh", hits: "........X...X..." },
      { voice: "snare", hits: "Xx..Xx.........." },
      { voice: "tomLow", hits: ".........x...x.." },
      { voice: "kick", hits: "..xx..xx..xx..xx" },
    ],
  },
  // The four-layer backbeat build: mute layers to practise each stage.
  "S7-E01": {
    lines: [
      { voice: "hihat", hits: "xxxx" },
      { voice: "snare", hits: ".X.X" },
      { voice: "kick", hits: "x.x." },
    ],
    note: "Build it like the lesson says: mute the snare and kick and play only hi-hat, then add the snare, then the kick.",
  },
  "S7-E02": {
    lines: [
      { voice: "hihat", hits: "XxXxXxXx" },
      { voice: "snare", hits: "..X...X." },
      { voice: "kick", hits: "x...x..." },
    ],
  },
  // Two of the bass-drum variations: bar 1 "1 and 3&", bar 2 "1, 1& and 3".
  "S7-E03": {
    lines: [
      { voice: "hihat", hits: rep("x", 16) },
      { voice: "snare", hits: rep("..X...X.", 2) },
      { voice: "kick", hits: "x....x..xx..x..." },
    ],
    note: "Bar 1 puts the kick on 1 and the & of 3; bar 2 on 1, the & of 1, and 3. Write out more of the ten variations yourself.",
  },
  "S7-E04": {
    lines: [
      { voice: "ride", hits: "xxxx" },
      { voice: "snare", hits: ".X.X" },
      { voice: "kick", hits: "x.x." },
      { voice: "hihatPedal", hits: ".x.x" },
    ],
  },
  // Open on the & of 4, close on 1.
  "S7-E05": {
    lines: [
      { voice: "hihat", hits: "xxxxxxxo" },
      { voice: "snare", hits: "..X...X." },
      { voice: "kick", hits: "x...x..." },
    ],
  },
  // Two-bar phrase, crash + kick on beat 1 of bar 1.
  "S8-E01": {
    lines: [
      { voice: "crash", hits: "x" + dots(15) },
      { voice: "hihat", hits: "." + rep("x", 15) },
      { voice: "snare", hits: rep("..X...X.", 2) },
      { voice: "kick", hits: rep("x...x...", 2) },
    ],
  },
  // One bar of groove, one bar of fill down the toms, back to the crash.
  "S8-E02": {
    sticking: ". . . . . . . . R L R L R L R L",
    lines: [
      { voice: "crash", hits: "x" + dots(15) },
      { voice: "hihat", hits: ".xxxxxxx" + dots(8) },
      { voice: "snare", hits: "..X...X.xx......" },
      { voice: "tomHigh", hits: "..........xx...." },
      { voice: "tomMid", hits: "............xx.." },
      { voice: "tomLow", hits: "..............xx" },
      { voice: "kick", hits: "x...x..." + dots(8) },
    ],
  },
  // Three bars of groove, a bar of 16th-note fill on the snare.
  "S8-E03": {
    sticking: dots(48).split("").join(" ") + " " + rep("R L ", 8).trim(),
    lines: [
      { voice: "crash", hits: "x" + dots(63) },
      { voice: "hihat", hits: "." + GROOVE_16_BAR.hihat.slice(1) + rep(GROOVE_16_BAR.hihat, 2) + dots(16) },
      { voice: "snare", hits: rep(GROOVE_16_BAR.snare, 3) + "XxxxXxxxXxxxXxxx" },
      { voice: "kick", hits: rep(GROOVE_16_BAR.kick, 3) + dots(16) },
    ],
  },
  // Groove, then a two-beat fill into the crash.
  "S8-E04": {
    lines: [
      { voice: "crash", hits: "x" + dots(15) },
      { voice: "hihat", hits: ".xxxxxxxxxxx...." },
      { voice: "snare", hits: "..X...X...X.xx.." },
      { voice: "tomHigh", hits: "..............x." },
      { voice: "tomLow", hits: "...............x" },
      { voice: "kick", hits: "x...x...x......." },
    ],
  },
  // 16th hats (the backbeat hand leaves the hat), kick on 1, 2e, 3& and 4a.
  "S8-E05": {
    lines: [
      { voice: "hihat", hits: "Xxxx.xxxXxxx.xxx" },
      { voice: "snare", hits: "....X.......X..." },
      { voice: "kick", hits: "x....x....x....x" },
    ],
  },
  // Highlife: bell pattern on the ride bell, cross-stick and hi-hat foot on 2 & 4.
  "S9-E01": {
    lines: [
      { voice: "rideBell", hits: "x.x.xx.x" },
      { voice: "crossStick", hits: "..x...x." },
      { voice: "kick", hits: "x..xx..." },
      { voice: "hihatPedal", hits: "..x...x." },
    ],
  },
  // 12/8: the African standard bell pattern over four dotted-quarter pulses.
  "S9-E02": {
    lines: [
      { voice: "rideBell", hits: "x.x.xx.x.x.x" },
      { voice: "snare", hits: "...X.....X.." },
      { voice: "kick", hits: "x.....x....." },
      { voice: "hihatPedal", hits: "x..x..x..x.." },
    ],
    note: "Feel two big beats per bar (the hi-hat foot) under the bell. The bell is the timeline everyone else locks to.",
  },
  // Slow 12/8 worship: ride 8ths, deep backbeat, crash to open the phrase.
  "S9-E03": {
    lines: [
      { voice: "crash", hits: "x" + dots(11) },
      { voice: "ride", hits: "." + rep("x", 11) },
      { voice: "snare", hits: "...X.....X.." },
      { voice: "kick", hits: "x.....x.x..." },
    ],
  },
  // Two beats of time (the "call"), two beats of answer around the kit.
  "S9-E04": {
    sticking: ". . . . . . . . R L R L K K . .",
    lines: [
      { voice: "crash", hits: dots(14) + "X." },
      { voice: "hihat", hits: "x.x.x.x." + dots(8) },
      { voice: "snare", hits: "....X...x.x....." },
      { voice: "tomHigh", hits: ".........x......" },
      { voice: "tomLow", hits: "...........x...." },
      { voice: "kick", hits: "x...........xxx." },
    ],
  },
  // Praise shout: four on the floor, galloping snare, backbeat accents.
  "S9-E05": {
    lines: [
      { voice: "crash", hits: "x" + dots(15) },
      { voice: "hihat", hits: dots(8) + "x" + dots(7) },
      { voice: "snare", hits: ".xx.Xxx..xx.Xxx." },
      { voice: "kick", hits: "x...x...x...x..." },
    ],
  },
  // Double bass 16ths under a locked backbeat.
  "S10-E01": {
    sticking: rep("R L ", 8).trim(),
    lines: [
      { voice: "hihat", hits: "x.......x......." },
      { voice: "snare", hits: "....X.......X..." },
      { voice: "kick", hits: rep("x", 16) },
    ],
    note: "Sticking row is your feet: right, left, right, left.",
  },
  // Linear sextuplets around the kit; crash replaces the first snare stroke.
  "S10-E02": {
    sticking: rep("R L K R L K R L K K R L ", 2).trim(),
    lines: [
      { voice: "crash", hits: "X" + dots(23) },
      { voice: "snare", hits: ".x........Xx" + "xx........Xx" },
      { voice: "tomHigh", hits: rep("...x........", 2) },
      { voice: "tomMid", hits: rep("....x.......", 2) },
      { voice: "tomLow", hits: rep("......xx....", 2) },
      { voice: "kick", hits: rep("..x..x..xx..", 2) },
    ],
  },
  // Endurance 16th pocket: hats, backbeat, ghosts, kick 1, 3, 3&.
  "S10-E03": {
    lines: [
      { voice: "hihat", hits: "x.x.x.x.x.x.x.x." },
      { voice: "snare", hits: ".g.gX.g..g.gX.g." },
      { voice: "kick", hits: "x.......x.x....." },
    ],
  },
};

// ---------------------------------------------------------------------------
// Sticking-pattern lessons: token → drum, from the lesson's own orchestration
// ---------------------------------------------------------------------------

const DEFAULT_VOICE: Record<string, KitVoice> = {
  K: "kick",
  R: "snare",
  L: "snare",
  H: "hihat",
  HH: "hihatPedal",
  C: "crash",
  RD: "ride",
  T1: "tomHigh",
  T2: "tomMid",
  FT: "tomLow",
};

/** Reads a lesson's orchestration description ("Ride Bell (6:8 Timeline)", "Floor Tom", …) as a drum. */
export function voiceFromDescription(text: string): KitVoice | null {
  const t = text.toLowerCase();
  if (/rest|silen/.test(t)) return null;
  if (/cross-?stick|rim click/.test(t)) return "crossStick";
  if (/bass drum|kick/.test(t)) return "kick";
  if (/open hi-?hat/.test(t)) return "hihatOpen";
  if (/hi-?hat.*(pedal|stepped|foot|chick)|(stepped|pedal).*hi-?hat/.test(t)) return "hihatPedal";
  if (/hi-?hat/.test(t)) return "hihat";
  if (/ride bell|bell/.test(t)) return "rideBell";
  if (/ride/.test(t)) return "ride";
  if (/crash/.test(t)) return "crash";
  if (/floor tom/.test(t)) return "tomLow";
  if (/mid tom/.test(t)) return "tomMid";
  if (/high tom|tom response/.test(t)) return "tomHigh";
  if (/snare/.test(t)) return "snare";
  return null;
}

export function notesPerBeatFor(subdivision: string): number {
  switch (subdivision) {
    case "quarter":
      return 1;
    case "8th":
      return 2;
    case "triplet":
      return 3;
    case "sextuplet":
      return 6;
    case "32nd":
      return 8;
    default:
      return 4;
  }
}

function beatsPerBarFor(timeSignature: string): number {
  if (timeSignature === "6/8") return 2;
  if (timeSignature === "2/4") return 2;
  if (timeSignature === "3/4") return 3;
  return 4;
}

const LEVEL: Record<string, number> = { x: 0.7, X: 1, g: 0.25, o: 0.7, f: 0.7, F: 1, d: 0.7, D: 1, b: 0.7, B: 1 };

const TOP_TO_BOTTOM: KitVoice[] = [
  "crash",
  "ride",
  "rideBell",
  "hihat",
  "hihatOpen",
  "tomHigh",
  "tomMid",
  "snare",
  "crossStick",
  "tomLow",
  "kick",
  "hihatPedal",
];

function slotsFromScore(score: LessonScore): { slots: PlaySlot[]; lines: ScoreLine[] } {
  const length = Math.max(...score.lines.map((l) => l.hits.length));
  const sticking = score.sticking?.split(" ") ?? [];
  const slots: PlaySlot[] = Array.from({ length }, (_, i) => {
    const hits: KitHit[] = [];
    let accent = false;
    let ornament: PlaySlot["ornament"];
    for (const line of score.lines) {
      const c = line.hits[i] ?? ".";
      if (c === ".") continue;
      const voice: KitVoice = line.voice === "hihat" && c === "o" ? "hihatOpen" : line.voice;
      hits.push({ voice, level: LEVEL[c] ?? 0.7 });
      if (c === "X" || c === "F" || c === "D") accent = true;
      if (c === "f" || c === "F") ornament = "flam";
      if (c === "d" || c === "D") ornament = "drag";
    }
    const token = sticking[i];
    const limb = token === "R" || token === "L" ? token : token === "K" ? "K" : undefined;
    return { hits, limb, accent, ornament, fromRudiment: hits.length > 0 };
  });
  const lines = [...score.lines].sort((a, b) => TOP_TO_BOTTOM.indexOf(a.voice) - TOP_TO_BOTTOM.indexOf(b.voice));
  return { slots, lines };
}

function slotsFromSticking(exercise: CurriculumExercise): { slots: PlaySlot[]; lines: ScoreLine[] } {
  const tokens = exercise.stickingPattern.split(/\s+/).filter(Boolean);
  const orch = exercise.orchestration ?? [];
  // Some lessons list one orchestration entry per note (positional, e.g. snare,
  // snare, high tom, high tom…); others list one entry per limb code.
  const positional = orch.length === tokens.length;
  const byLimb = new Map<string, KitVoice>();
  for (const o of orch) {
    const v = voiceFromDescription(o.voice);
    if (v && !byLimb.has(o.limb)) byLimb.set(o.limb, v);
  }
  const voices: (KitVoice | null)[] = tokens.map((tok, i) => {
    if (tok === "REST") return null;
    const fromText = positional ? voiceFromDescription(orch[i].voice) : null;
    return fromText ?? byLimb.get(tok) ?? DEFAULT_VOICE[tok] ?? "snare";
  });
  const events = exercise.patternEvents.events;
  const slots: PlaySlot[] = tokens.map((tok, i) => {
    const voice = voices[i];
    const accent = !!events[i]?.accent;
    if (!voice) return { hits: [], fromRudiment: false };
    const limb = tok === "R" || tok === "L" ? tok : tok === "K" ? "K" : undefined;
    return { hits: [{ voice, level: accent ? 1 : 0.7 }], limb, accent, fromRudiment: true };
  });
  const used = [...new Set(voices.filter((v): v is KitVoice => !!v))].sort(
    (a, b) => TOP_TO_BOTTOM.indexOf(a) - TOP_TO_BOTTOM.indexOf(b)
  );
  const lines: ScoreLine[] = used.map((voice) => ({
    voice,
    hits: tokens.map((_, i) => (voices[i] === voice ? (slots[i].accent ? "X" : "x") : ".")).join(""),
  }));
  return { slots, lines };
}

function rudimentPlayback(exercise: CurriculumExercise): LessonPlayback | null {
  const match = /PAS #(\d+)/.exec(exercise.name);
  const rudiment = match ? getRudimentByNumber(Number(match[1])) : undefined;
  const learn = rudiment ? buildRudimentMethod(rudiment)[0]?.exercises[0] : undefined;
  if (!learn) return null;
  const hits = learn.slots
    .map((slot) => {
      if (slot.hits.length === 0) return ".";
      if (slot.ornament === "flam") return slot.accent ? "F" : "f";
      if (slot.ornament === "drag") return slot.accent ? "D" : "d";
      if (slot.bounce) return slot.accent ? "B" : "b";
      return slot.accent ? "X" : "x";
    })
    .join("");
  return {
    slots: learn.slots,
    lines: [{ voice: "snare", hits }],
    sticking: learn.slots.map((s) => s.limb ?? "."),
    notesPerBeat: learn.notesPerBeat,
    beatsPerBar: learn.beatsPerBar,
    scored: false,
  };
}

export function buildLessonPlayback(exercise: CurriculumExercise): LessonPlayback {
  const score = LESSON_SCORES[exercise.id];
  const notesPerBeat = notesPerBeatFor(exercise.subdivision);
  const beatsPerBar = score?.beatsPerBar ?? beatsPerBarFor(exercise.timeSignature);
  const rudiment = score ? null : rudimentPlayback(exercise);
  if (rudiment) return rudiment;
  if (score) {
    const { slots, lines } = slotsFromScore(score);
    return {
      slots,
      lines,
      sticking: score.sticking ? score.sticking.split(" ") : null,
      notesPerBeat,
      beatsPerBar,
      note: score.note,
      scored: true,
    };
  }
  const { slots, lines } = slotsFromSticking(exercise);
  return {
    slots,
    lines,
    sticking: exercise.stickingPattern.split(/\s+/).filter(Boolean),
    notesPerBeat,
    beatsPerBar,
    scored: false,
  };
}
