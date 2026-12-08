// The rudiment METHOD: how a teacher takes a rudiment from "I can play the
// sticking" to "I can use it in a song". Every step is generated from the
// rudiment's own sticking in src/data/rudiments.ts using standard,
// widely-taught development techniques (accent permutations, inversions,
// rhythmic re-grouping, kit orchestration, grooves and fills). Nothing here is
// a transcription of any particular drummer — it's method, not repertoire.
//
// Pure and synchronous: no audio, no storage. Played by
// src/audio/KitPatternPlayer.ts, progress kept by rudimentMethodService.ts.

import { PAS_RUDIMENTS, type RudimentDefinition, type RudimentStroke } from "./rudiments";
import { RUDIMENTS as HANDBOOK_RUDIMENTS } from "./handbook/rudiments";

// ---------------------------------------------------------------------------
// Notes: grace strokes collapsed into ornaments
// ---------------------------------------------------------------------------

export type Hand = "R" | "L";
export type Ornament = "flam" | "drag";

/** One rhythmic note of a rudiment. Grace notes are NOT notes — they ride on the next main stroke. */
export interface RudimentNote {
  hand: Hand;
  accent: boolean;
  /** Double-stroke / buzz note (rebound). */
  diddle: boolean;
  ornament?: Ornament;
  /** Played as two strokes (32nds) of the same hand in the time of one note. */
  bounce?: boolean;
  /** Silence that holds the rhythm (e.g. after a roll's release note). */
  rest?: boolean;
  /** Index of this note's main stroke in the source `strokes` array (for highlighting). */
  strokeIndex: number;
}

/**
 * Collapses grace strokes into the following main stroke. In the source data a
 * flam is a `grace` stroke before its main note, and a drag is one or more
 * `grace + diddle` strokes; neither takes a rhythmic slot of its own.
 */
export function toNotes(strokes: RudimentStroke[]): RudimentNote[] {
  const notes: RudimentNote[] = [];
  let pending: Ornament | undefined;
  strokes.forEach((s, i) => {
    if (s.rest) {
      notes.push({ hand: s.hand, accent: false, diddle: false, rest: true, strokeIndex: i });
      pending = undefined;
      return;
    }
    if (s.grace) {
      pending = s.diddle || pending === "drag" ? "drag" : "flam";
      return;
    }
    notes.push({
      hand: s.hand,
      accent: !!s.accent,
      diddle: !!s.diddle,
      ornament: pending,
      ...(s.bounce ? { bounce: true } : {}),
      strokeIndex: i,
    });
    pending = undefined;
  });
  return notes;
}

export function notesPerBeatOf(subdivision: RudimentDefinition["subdivision"]): number {
  switch (subdivision) {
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

// ---------------------------------------------------------------------------
// Method model
// ---------------------------------------------------------------------------

export type KitVoice =
  | "snare"
  | "crossStick"
  | "hihat"
  | "hihatOpen"
  | "hihatPedal"
  | "ride"
  | "rideBell"
  | "kick"
  | "crash"
  | "tomHigh"
  | "tomMid"
  | "tomLow";

export interface KitHit {
  voice: KitVoice;
  /** 0..1 loudness: ~0.25 ghost, ~0.55 tap, 1 accent. */
  level: number;
}

/** One grid slot of an exercise. */
export interface PlaySlot {
  hits: KitHit[];
  /** The limb playing the rudiment note here ("K" = moved to the bass drum). */
  limb?: Hand | "K";
  accent?: boolean;
  ornament?: Ornament;
  /** Play this slot's hit twice (a bounced 32nd-note double). */
  bounce?: boolean;
  /** True for notes that come from the rudiment (vs. groove/time-keeping notes). */
  fromRudiment: boolean;
}

export interface MethodExercise {
  id: string;
  title: string;
  detail: string;
  notesPerBeat: number;
  beatsPerBar: number;
  slots: PlaySlot[];
  startBpm: number;
  targetBpm: number;
  /** Single-surface exercises can be measured by the Timing Coach. */
  timingCheck: boolean;
}

export type MethodStepId = "learn" | "accents" | "inversions" | "rhythms" | "kit" | "grooves" | "fills";

export interface MethodStep {
  id: MethodStepId;
  title: string;
  /** Why a teacher gives you this step. */
  teacherNote: string;
  /** What to listen for while you play it. */
  listenFor: string;
  exercises: MethodExercise[];
}

const LEVEL = { ghost: 0.25, tap: 0.55, accent: 1 } as const;
const MAX_LOOP_NOTES = 48;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Loop length that brings the sticking back to beat 1, capped so long rolls stay practical. */
function loopLength(stickingLength: number, notesPerBeat: number): number {
  const lcm = (stickingLength * notesPerBeat) / gcd(stickingLength, notesPerBeat);
  if (lcm <= MAX_LOOP_NOTES) return lcm;
  // Too long to loop cleanly: one 4-beat bar, restarting the sticking each bar.
  return notesPerBeat * 4;
}

/** Repeats `notes` to fill `count` slots (restarting from the top, truncating the last pass). */
function cycle<T>(notes: T[], count: number): T[] {
  return Array.from({ length: count }, (_, i) => notes[i % notes.length]);
}

const mirror = (h: Hand): Hand => (h === "R" ? "L" : "R");
const handKey = (notes: RudimentNote[]) => notes.map((n) => n.hand).join("");
const mirrorKey = (notes: RudimentNote[]) => notes.map((n) => mirror(n.hand)).join("");

function snareSlot(n: RudimentNote, accent = n.accent): PlaySlot {
  if (n.rest) return { hits: [], fromRudiment: false };
  return {
    hits: [{ voice: "snare", level: accent ? LEVEL.accent : n.diddle ? LEVEL.tap * 0.85 : LEVEL.tap }],
    limb: n.hand,
    accent,
    ornament: n.ornament,
    bounce: n.bounce,
    fromRudiment: true,
  };
}

/** A rest in the rudiment silences its own notes but keeps time-keeping hits (kick, crash). */
function restAware(n: RudimentNote, slot: PlaySlot): PlaySlot {
  if (!n.rest) return slot;
  return { hits: slot.hits.filter((h) => h.voice === "kick" || h.voice === "crash"), fromRudiment: false };
}

function addHit(slot: PlaySlot, hit: KitHit): PlaySlot {
  return { ...slot, hits: [...slot.hits, hit] };
}

function clampBpm(bpm: number): number {
  return Math.max(40, Math.min(180, Math.round(bpm)));
}

const SUBDIVISION_NAMES: Record<number, string> = {
  2: "8th notes",
  3: "triplets",
  4: "16th notes",
  6: "sextuplets",
  8: "32nd notes",
};

interface Tempos {
  beginner: number;
  intermediate: number;
  advanced: number;
}

function temposFor(r: RudimentDefinition): Tempos {
  const h = HANDBOOK_RUDIMENTS.find((x) => x.number === r.number);
  return {
    beginner: h?.beginnerBpm ?? r.minBpm,
    intermediate: h?.intermediateBpm ?? r.defaultBpm,
    advanced: h?.advancedBpm ?? r.maxBpm,
  };
}

/** Keep the note RATE comparable when the same sticking moves to a denser or sparser grid. */
function rateMatched(bpm: number, fromNpb: number, toNpb: number): number {
  return clampBpm((bpm * fromNpb) / toNpb);
}

// ---------------------------------------------------------------------------
// The method
// ---------------------------------------------------------------------------

export function buildRudimentMethod(r: RudimentDefinition): MethodStep[] {
  const base = toNotes(r.strokes);
  const leftLead = r.alternateStrokes
    ? toNotes(r.alternateStrokes)
    : base.map((n) => ({ ...n, hand: mirror(n.hand) }));
  const npb = notesPerBeatOf(r.subdivision);
  const t = temposFor(r);
  const isBuzz = base.every((n) => n.diddle) && r.number === 4;
  const compound = npb === 3 || npb === 6;
  const steps: MethodStep[] = [];

  const exercise = (
    id: string,
    title: string,
    detail: string,
    slots: PlaySlot[],
    opts: { npb?: number; start?: number; target?: number; timingCheck?: boolean } = {}
  ): MethodExercise => ({
    id: `${r.id}:${id}`,
    title,
    detail,
    notesPerBeat: opts.npb ?? npb,
    beatsPerBar: 4,
    slots,
    startBpm: clampBpm(opts.start ?? t.beginner),
    targetBpm: clampBpm(opts.target ?? t.intermediate),
    timingCheck: opts.timingCheck ?? false,
  });

  // 1. LEARN IT -------------------------------------------------------------
  steps.push({
    id: "learn",
    title: "Learn it",
    teacherNote:
      "Before anything fancy, the sticking must be automatic with either hand leading. Start slow enough that every stroke is perfect — speed comes later and only from clean repetitions.",
    listenFor: ornamentAdvice(base) ?? "Every note the same volume and the same distance apart, except the written accents.",
    exercises: [
      exercise("learn-r", "Right hand lead", r.sticking, cycle(base, loopLength(base.length, npb)).map((n) => snareSlot(n)), {
        timingCheck: true,
      }),
      exercise(
        "learn-l",
        "Left hand lead",
        r.alternateSticking ?? leftLead.map((n) => n.hand).join(" "),
        cycle(leftLead, loopLength(leftLead.length, npb)).map((n) => snareSlot(n)),
        { timingCheck: true }
      ),
    ],
  });

  // 2. ACCENTS ----------------------------------------------------------------
  const plain = base.map((n) => ({ ...n, accent: false }));
  const accentLen = loopLength(plain.length, npb);
  const accentExercises: MethodExercise[] = [];
  const positions = npb === 6 ? [0, 2, 3, 5] : npb === 8 ? [0, 2, 4, 6] : Array.from({ length: npb }, (_, i) => i);
  for (const p of positions) {
    const label = positionName(npb, p);
    accentExercises.push(
      exercise(
        `accent-${p}`,
        `Accent on the "${label}"`,
        `Same sticking, one accent per beat on the ${label}. Everything else stays soft.`,
        cycle(plain, accentLen).map((n, i) => snareSlot(n, i % npb === p)),
        { timingCheck: true }
      )
    );
  }
  const swellLen = Math.max(accentLen, npb * 8);
  accentExercises.push(
    exercise(
      "swell",
      "Soft to loud and back",
      "Two bars getting louder, two bars getting softer — without speeding up as you get louder.",
      cycle(plain, swellLen * 2).map((n, i, all) => {
        const half = all.length / 2;
        const shape = i < half ? i / half : (all.length - i) / half;
        return n.rest ? snareSlot(n) : { ...snareSlot(n, false), hits: [{ voice: "snare" as const, level: 0.12 + 0.88 * shape }] };
      }),
      { timingCheck: true }
    )
  );
  steps.push({
    id: "accents",
    title: "Accents and dynamics",
    teacherNote:
      "Moving the accent forces each hand to play loud and soft at any moment. This is what turns a sticking into music — and it's the control you need for ghost notes and backbeats later.",
    listenFor:
      "A big gap between loud and soft: accents from high sticks (about 30 cm), soft notes from low sticks (about 3 cm). The soft notes must not creep louder after an accent.",
    exercises: accentExercises,
  });

  // 3. INVERSIONS -------------------------------------------------------------
  if (!isBuzz) {
    const seen = new Set([handKey(base), mirrorKey(base)]);
    const inversions: MethodExercise[] = [];
    for (let k = 1; k < base.length && inversions.length < 3; k++) {
      if (base[k].rest) continue;
      const turned = [...base.slice(k), ...base.slice(0, k)];
      // Written right-hand lead, as inversions are usually taught.
      const rotated = turned[0].hand === "L" ? turned.map((n) => ({ ...n, hand: mirror(n.hand) })) : turned;
      if (seen.has(handKey(rotated)) || seen.has(mirrorKey(rotated))) continue;
      seen.add(handKey(rotated));
      const half = rotated.length % 2 === 0 ? rotated.length / 2 : -1;
      const halvesMirror =
        half > 0 && rotated.slice(half).every((n, i) => n.hand === mirror(rotated[i].hand));
      const accented = rotated.map((n, i) => ({ ...n, accent: i === 0 || (halvesMirror && i === half) }));
      inversions.push(
        exercise(
          `inversion-${k}`,
          `Inversion ${inversions.length + 1}`,
          `Start the sticking from note ${k + 1}: ${accented.map((n) => n.hand).join(" ")}. Accent the first note of each group.`,
          cycle(accented, loopLength(accented.length, npb)).map((n) => snareSlot(n)),
          { timingCheck: true }
        )
      );
    }
    if (inversions.length > 0) {
      steps.push({
        id: "inversions",
        title: "Inversions",
        teacherNote:
          "An inversion starts the same sticking from a different note. Each one puts the doubles and accents in new places, which gives you completely different grooves and fills from one rudiment.",
        listenFor: "That the new starting note feels like beat 1 — count out loud until it does.",
        exercises: inversions,
      });
    }
  }

  // 4. RHYTHMS ----------------------------------------------------------------
  const rhythmNpbs = [2, 3, 4, 6].filter((x) => x !== npb && !(npb === 8 && x < 4));
  steps.push({
    id: "rhythms",
    title: "New rhythms",
    teacherNote:
      "The same hands over a different pulse. Played as triplets or sextuplets, any rudiment becomes 6/8 and 12/8 vocabulary — the feel of so much African and gospel praise music. When the sticking doesn't fit the beat evenly, it travels across the barline: great for your counting.",
    listenFor: "The click stays on the beat while the sticking moves over it. Count the beats, not the sticking.",
    exercises: rhythmNpbs.map((x) =>
      exercise(
        `rhythm-${x}`,
        `As ${SUBDIVISION_NAMES[x]}`,
        x === 3 || x === 6
          ? `${x} notes per click — the compound (6/8, 12/8) feel.`
          : `${x} notes per click.`,
        cycle(base, loopLength(base.length, x)).map((n) => snareSlot(n)),
        {
          npb: x,
          start: rateMatched(t.beginner, npb, x),
          target: rateMatched(t.intermediate, npb, x),
          timingCheck: x <= 4,
        }
      )
    ),
  });

  // 5. AROUND THE KIT ---------------------------------------------------------
  const kitLen = loopLength(base.length, npb);
  const kitNotes = cycle(base, kitLen);
  const hasAccents = base.some((n) => n.accent);
  const kitAccent = (n: RudimentNote, i: number) => (hasAccents ? n.accent : i % npb === 0);
  const toms: KitVoice[] = ["snare", "tomHigh", "tomMid", "tomLow"];
  steps.push({
    id: "kit",
    title: "Around the kit",
    teacherNote:
      "Now take it off the pad. Splitting the hands between drums and cymbals, and moving accents to the toms, is exactly how drummers turn rudiments into the sounds you hear on stage.",
    listenFor: "The same evenness you had on the pad. Moving between drums must not make you rush or lose volume control.",
    exercises: [
      exercise(
        "kit-split",
        "Right hand hi-hat, left hand snare",
        "Right-hand notes on the hi-hat, left-hand notes on the snare, quarter notes on the bass drum.",
        kitNotes.map((n, i) => {
          const accent = kitAccent(n, i);
          const slot: PlaySlot = {
            hits: [
              n.hand === "R"
                ? { voice: "hihat", level: accent ? 0.85 : 0.5 }
                : { voice: "snare", level: accent ? LEVEL.accent : LEVEL.ghost },
            ],
            limb: n.hand,
            accent,
            ornament: n.ornament,
            bounce: n.bounce,
            fromRudiment: true,
          };
          return i % npb === 0 ? addHit(restAware(n, slot), { voice: "kick", level: 0.85 }) : restAware(n, slot);
        })
      ),
      exercise(
        "kit-accents",
        "Accents on the toms",
        hasAccents
          ? "Accented notes jump to the toms (right hand floor tom, left hand high tom); everything else stays soft on the snare."
          : "This rudiment has no written accents, so accent the first note of each beat on the toms.",
        kitNotes.map((n, i) => {
          const accent = kitAccent(n, i);
          const hits: KitHit[] = accent
            ? [{ voice: n.hand === "R" ? "tomLow" : "tomHigh", level: LEVEL.accent }]
            : [{ voice: "snare", level: LEVEL.ghost }];
          if (i === 0) hits.push({ voice: "crash", level: 0.7 }, { voice: "kick", level: 0.9 });
          return restAware(n, { hits, limb: n.hand, accent, ornament: n.ornament, bounce: n.bounce, fromRudiment: true });
        })
      ),
      exercise(
        "kit-toms",
        "Down the toms",
        "Each beat moves one drum lower: snare, high tom, middle tom, floor tom.",
        cycle(base, npb * 4).map((n, i) =>
          restAware(n, {
            hits: [{ voice: toms[Math.floor(i / npb) % 4], level: n.accent ? LEVEL.accent : 0.7 }],
            limb: n.hand,
            accent: n.accent,
            ornament: n.ornament,
            bounce: n.bounce,
            fromRudiment: true,
          })
        )
      ),
      exercise(
        "kit-linear",
        "Hands and feet (linear)",
        "Right hand stays on the snare and toms, every left-hand note moves to the bass drum. No two limbs ever hit together — the linear sound heard in so many gospel fills.",
        kitNotes.map((n, i) =>
          n.rest
            ? { hits: [], fromRudiment: false }
            : n.hand === "L"
            ? { hits: [{ voice: "kick", level: 0.9 }], limb: "K" as const, fromRudiment: true }
            : {
                hits: [{ voice: (kitAccent(n, i) ? "tomHigh" : "snare") as KitVoice, level: kitAccent(n, i) ? LEVEL.accent : 0.6 }],
                limb: "R" as const,
                accent: kitAccent(n, i),
                ornament: n.ornament,
                bounce: n.bounce,
                fromRudiment: true,
              }
        )
      ),
    ],
  });

  // 6. GROOVES ----------------------------------------------------------------
  if (!isBuzz) {
    const bar = npb * 4;
    const grooveNotes = cycle(base, bar);
    const feel = compound ? "12/8" : "4/4";
    steps.push({
      id: "grooves",
      title: "Grooves",
      teacherNote: `A rudiment you can only play as an exercise isn't finished. Here it becomes a ${feel} beat: the right hand plays time, the left hand fills the gaps with ghost notes, and the backbeat cuts through. This is where rudiments make your grooves sound alive in church.`,
      listenFor: "Ghost notes so soft they're felt more than heard, and a backbeat that's clearly the loudest sound. The groove should feel like music, not an exercise.",
      exercises: [
        exercise(
          "groove-hihat",
          `${feel} groove with ghost notes`,
          "Right hand on the hi-hat, left hand ghost notes on the snare, backbeat on 2 and 4, bass drum on 1 and 3.",
          grooveNotes.map((n, i) => {
            const beat = Math.floor(i / npb);
            const onBeat = i % npb === 0;
            if (onBeat && (beat === 1 || beat === 3)) {
              return { hits: [{ voice: "snare", level: LEVEL.accent }], limb: n.hand, accent: true, fromRudiment: true };
            }
            const slot: PlaySlot = {
              hits: [n.hand === "R" ? { voice: "hihat", level: n.accent ? 0.8 : 0.5 } : { voice: "snare", level: LEVEL.ghost }],
              limb: n.hand,
              accent: n.accent,
              fromRudiment: true,
            };
            return onBeat && (beat === 0 || beat === 2) ? addHit(restAware(n, slot), { voice: "kick", level: 0.9 }) : restAware(n, slot);
          }),
          { start: rateMatched(t.beginner, npb, npb), target: t.intermediate }
        ),
        exercise(
          "groove-halftime",
          "Half-time worship groove",
          "Right hand on the ride, left hand ghost notes, one big backbeat on beat 3, bass drum on 1 and just before beat 3. Slow and wide — for worship.",
          grooveNotes.map((n, i) => {
            const beat = Math.floor(i / npb);
            const onBeat = i % npb === 0;
            if (onBeat && beat === 2) {
              return { hits: [{ voice: "snare", level: LEVEL.accent }], limb: n.hand, accent: true, fromRudiment: true };
            }
            const slot: PlaySlot = {
              hits: [n.hand === "R" ? { voice: "ride", level: n.accent ? 0.75 : 0.5 } : { voice: "snare", level: LEVEL.ghost * 0.8 }],
              limb: n.hand,
              accent: n.accent,
              fromRudiment: true,
            };
            return (onBeat && beat === 0) || i === npb * 2 - 1 ? addHit(restAware(n, slot), { voice: "kick", level: 0.9 }) : restAware(n, slot);
          }),
          { start: clampBpm(t.beginner * 0.9), target: clampBpm(t.intermediate * 0.8) }
        ),
      ],
    });
  }

  // 7. FILLS ------------------------------------------------------------------
  const timeBar = (withCrash: boolean): PlaySlot[] =>
    Array.from({ length: npb * 4 }, (_, i) => {
      const beat = Math.floor(i / npb);
      const pos = i % npb;
      const hits: KitHit[] = [];
      const cymbalHere = pos === 0 || (!compound && pos === npb / 2) || (compound && pos % (npb / 3) === 0);
      if (cymbalHere) hits.push(withCrash && i === 0 ? { voice: "crash", level: 0.8 } : { voice: "hihat", level: pos === 0 ? 0.6 : 0.45 });
      if (pos === 0 && (beat === 0 || beat === 2)) hits.push({ voice: "kick", level: 0.9 });
      if (pos === 0 && (beat === 1 || beat === 3)) hits.push({ voice: "snare", level: LEVEL.accent });
      return { hits, fromRudiment: false };
    });
  const fillLengths = [1, 2, 4];
  steps.push({
    id: "fills",
    title: "Fills",
    teacherNote:
      "The real test: a bar of time, then the rudiment as a fill, landing on a crash right on beat 1. Short fills first. A clean one-beat fill that lands perfectly beats a long fill that falls apart — the band and the congregation follow your landing.",
    listenFor: "The groove doesn't slow down going into the fill, and the crash on 1 lands exactly with the click.",
    exercises: fillLengths.map((beats) => {
      const fillSlots = beats * npb;
      const fill = cycle(base, fillSlots).map((n, i): PlaySlot => {
        const drum = toms[Math.min(3, Math.floor((i / fillSlots) * 4))];
        return restAware(n, {
          hits: [{ voice: drum, level: n.accent ? LEVEL.accent : 0.7 }],
          limb: n.hand,
          accent: n.accent,
          ornament: n.ornament,
          bounce: n.bounce,
          fromRudiment: true,
        });
      });
      const secondBar = [...timeBar(false).slice(0, npb * (4 - beats)), ...fill];
      return exercise(
        `fill-${beats}`,
        beats === 4 ? "Full-bar fill" : `${beats}-beat fill`,
        `One bar of time, then ${beats === 4 ? "a whole bar" : beats === 1 ? "the last beat" : `the last ${beats} beats`} as a fill down the toms, landing on the crash.`,
        [...timeBar(true), ...secondBar],
        { start: clampBpm(t.beginner), target: clampBpm(t.intermediate * 0.9) }
      );
    }),
  });

  return steps;
}

function positionName(npb: number, p: number): string {
  const names: Record<number, string[]> = {
    2: ["1", "&"],
    3: ["1", "trip", "let"],
    4: ["1", "e", "&", "a"],
    6: ["1", "2nd note", "3rd note", "4th note", "5th note", "6th note"],
    8: ["1", "2nd note", "e", "4th note", "&", "6th note", "a", "8th note"],
  };
  return names[npb]?.[p] ?? `note ${p + 1}`;
}

function ornamentAdvice(notes: RudimentNote[]): string | null {
  if (notes.some((n) => n.ornament === "drag")) {
    return "Drag grace notes are a soft, close 'buzz' from about 3 cm, tucked right against the main note. The main note stays full and on the beat.";
  }
  if (notes.some((n) => n.ornament === "flam")) {
    return "Grace note low (about 3 cm), main note high (about 30 cm), both hands moving together. Aim for one thick 'flam' sound — never two separate hits, never a 'flat' flam where they land together.";
  }
  return null;
}

/** Which method steps exist for a rudiment, in teaching order (some rudiments skip a step). */
export function methodStepIds(r: RudimentDefinition): MethodStepId[] {
  return buildRudimentMethod(r).map((s) => s.id);
}

export function getRudimentDefinition(id: string): RudimentDefinition | undefined {
  return PAS_RUDIMENTS.find((r) => r.id === id);
}
