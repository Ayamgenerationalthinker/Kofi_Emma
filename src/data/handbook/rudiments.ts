// Section 28: the 40 PAS International Drum Rudiments — standard,
// publicly documented rudiment names and groupings (Percussive Arts
// Society). Sticking notation for the roll/diddle rudiments is exact;
// notation for flam and drag rudiments is necessarily approximate in plain
// R/L text (grace notes aren't well represented that way), so read the
// `notationCaveat` field before treating a flam/drag sticking as
// authoritative — conventions genuinely vary by source and by grip style.

import { getRudimentByNumber } from "../rudiments";

export type RudimentCategory = "Roll" | "Diddle" | "Flam" | "Drag";

export interface Rudiment {
  id: string;
  number: number;
  name: string;
  category: RudimentCategory;
  sticking: string;
  description: string;
  purpose: string;
  beginnerBpm: number;
  intermediateBpm: number;
  advancedBpm: number;
  application: string;
  notationCaveat?: string;
}

const FLAM_DRAG_CAVEAT =
  "Grace-note timing and grip conventions for flams and drags vary between teaching traditions. Treat this sticking as a practice starting point, not the only correct notation.";

const RUDIMENT_LIST: Rudiment[] = [
  // A. Single Stroke Roll Rudiments
  { id: "single-stroke-roll", number: 1, name: "Single Stroke Roll", category: "Roll", sticking: "", description: "Alternating single strokes played as a continuous, even stream.", purpose: "The foundation of all hand technique — every other rudiment builds on single-stroke control.", beginnerBpm: 60, intermediateBpm: 100, advancedBpm: 160, application: "Fast praise fills, linear phrasing, sustained grooves." },
  { id: "single-stroke-four", number: 2, name: "Single Stroke Four", category: "Roll", sticking: "", description: "A four-note single-stroke grouping — three quick notes leading into an accented fourth.", purpose: "Isolates single-stroke control over a short, countable grouping.", beginnerBpm: 60, intermediateBpm: 100, advancedBpm: 150, application: "Short fill fragments, accent studies." },
  { id: "single-stroke-seven", number: 3, name: "Single Stroke Seven", category: "Roll", sticking: "", description: "A seven-note single-stroke grouping that resolves on the opposite hand from where it started.", purpose: "Trains odd-numbered groupings, useful for phrase displacement.", beginnerBpm: 60, intermediateBpm: 100, advancedBpm: 150, application: "Odd-meter phrasing, solo vocabulary." },
  // B. Multiple Bounce Roll Rudiments
  { id: "multiple-bounce-roll", number: 4, name: "Multiple Bounce Roll", category: "Roll", sticking: "", description: "A sustained \"buzz\" or \"press\" roll created by controlled multiple bounces per stroke, alternating hands.", purpose: "Develops stick-pressure control for a smooth, sustained roll sound.", beginnerBpm: 60, intermediateBpm: 90, advancedBpm: 130, application: "Dynamic swells, cymbal-roll-style textures on the snare." },
  { id: "triple-stroke-roll", number: 5, name: "Triple Stroke Roll", category: "Roll", sticking: "", description: "Three controlled strokes per hand, alternating — a discrete (non-buzzed) version of a sustained roll.", purpose: "Bridges single/double stroke control toward multiple-bounce technique.", beginnerBpm: 60, intermediateBpm: 90, advancedBpm: 130, application: "Controlled roll textures, dynamic buildups." },
  // C. Double Stroke Open Roll Rudiments
  { id: "double-stroke-open-roll", number: 6, name: "Double Stroke Open Roll", category: "Roll", sticking: "", description: "Two controlled bounce strokes per hand, alternating, played evenly and \"open\" (each stroke clearly articulated).", purpose: "The foundation of every longer roll rudiment below.", beginnerBpm: 60, intermediateBpm: 100, advancedBpm: 150, application: "Roll-based fills, snare drum rudimental vocabulary." },
  { id: "five-stroke-roll", number: 7, name: "Five Stroke Roll", category: "Roll", sticking: "", description: "A double-stroke roll of five notes, resolving on a single accented stroke.", purpose: "Introduces the roll-plus-resolution shape common to all the longer rolls.", beginnerBpm: 60, intermediateBpm: 100, advancedBpm: 150, application: "Short accented fills." },
  { id: "six-stroke-roll", number: 8, name: "Six Stroke Roll", category: "Roll", sticking: "", description: "A six-note roll combining single and double strokes with an accent pattern.", purpose: "Common rudimental building block for gospel-style linear fills.", beginnerBpm: 60, intermediateBpm: 100, advancedBpm: 150, application: "Fill construction, orchestrated across the kit." },
  { id: "seven-stroke-roll", number: 9, name: "Seven Stroke Roll", category: "Roll", sticking: "", description: "A seven-note double-stroke roll resolving on a single accented stroke.", purpose: "Extends roll length while keeping the double-stroke-plus-accent shape.", beginnerBpm: 60, intermediateBpm: 95, advancedBpm: 145, application: "Extended fills, dynamic builds." },
  { id: "nine-stroke-roll", number: 10, name: "Nine Stroke Roll", category: "Roll", sticking: "", description: "A nine-note double-stroke roll resolving on a single accented stroke.", purpose: "Further extends roll length and endurance.", beginnerBpm: 55, intermediateBpm: 90, advancedBpm: 140, application: "Extended fills, roll etudes." },
  { id: "ten-stroke-roll", number: 11, name: "Ten Stroke Roll", category: "Roll", sticking: "", description: "A ten-note double-stroke roll resolving on two alternating accented strokes.", purpose: "Trains a longer roll with a two-note resolution.", beginnerBpm: 55, intermediateBpm: 90, advancedBpm: 140, application: "Extended fills, roll etudes." },
  { id: "eleven-stroke-roll", number: 12, name: "Eleven Stroke Roll", category: "Roll", sticking: "", description: "An eleven-note double-stroke roll resolving on a single accented stroke.", purpose: "Continues the odd-numbered roll family.", beginnerBpm: 55, intermediateBpm: 90, advancedBpm: 135, application: "Extended fills, roll etudes." },
  { id: "thirteen-stroke-roll", number: 13, name: "Thirteen Stroke Roll", category: "Roll", sticking: "", description: "A thirteen-note double-stroke roll resolving on a single accented stroke.", purpose: "Extends endurance and control over a longer roll.", beginnerBpm: 50, intermediateBpm: 85, advancedBpm: 130, application: "Extended fills, dynamic control studies." },
  { id: "fifteen-stroke-roll", number: 14, name: "Fifteen Stroke Roll", category: "Roll", sticking: "", description: "A fifteen-note double-stroke roll resolving on a single accented stroke.", purpose: "Advanced endurance and evenness across a long roll.", beginnerBpm: 50, intermediateBpm: 85, advancedBpm: 130, application: "Extended fills, professional roll vocabulary." },
  { id: "seventeen-stroke-roll", number: 15, name: "Seventeen Stroke Roll", category: "Roll", sticking: "", description: "A seventeen-note double-stroke roll resolving on a single accented stroke.", purpose: "The longest standard roll — maximum endurance and evenness.", beginnerBpm: 50, intermediateBpm: 80, advancedBpm: 125, application: "Extended fills, professional roll vocabulary." },
  // Diddle Rudiments
  { id: "single-paradiddle", number: 16, name: "Single Paradiddle", category: "Diddle", sticking: "", description: "Two single strokes followed by a double stroke (diddle), alternating leading hand each repetition.", purpose: "Bridges single strokes and doubles into one compound sticking — the most-used rudiment in gospel drumming.", beginnerBpm: 60, intermediateBpm: 100, advancedBpm: 150, application: "Hand-to-foot orchestration, grooves, fills." },
  { id: "double-paradiddle", number: 17, name: "Double Paradiddle", category: "Diddle", sticking: "", description: "Four single strokes followed by a double stroke, alternating leading hand.", purpose: "Extends the paradiddle shape over a longer, six-note-feel phrase.", beginnerBpm: 55, intermediateBpm: 90, advancedBpm: 140, application: "Longer fill phrases, odd groupings." },
  { id: "triple-paradiddle", number: 18, name: "Triple Paradiddle", category: "Diddle", sticking: "", description: "Six single strokes followed by a double stroke, alternating leading hand.", purpose: "Further extends the paradiddle family for advanced phrasing.", beginnerBpm: 50, intermediateBpm: 85, advancedBpm: 130, application: "Advanced solo vocabulary." },
  { id: "single-paradiddle-diddle", number: 19, name: "Single Paradiddle-Diddle", category: "Diddle", sticking: "", description: "One single-stroke pair followed by two double strokes.", purpose: "A six-note diddle figure that fits triplet and 6/8 phrasing — very common in gospel fills.", beginnerBpm: 60, intermediateBpm: 100, advancedBpm: 150, application: "Gospel fills, six-note linear phrases." },
  // Flam Rudiments
  { id: "flam", number: 20, name: "Flam", category: "Flam", sticking: "", description: "A grace note played just before, and softer than, the main note on the opposite hand — alternated.", purpose: "The foundation of every flam rudiment below and a core gospel dynamic-accent device.", beginnerBpm: 55, intermediateBpm: 85, advancedBpm: 130, application: "Accent emphasis on backbeats and fill entrances.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "flam-accent", number: 21, name: "Flam Accent", category: "Flam", sticking: "", description: "Groups of three with a flam on the first note of each group, alternating hands: lR L R, rL R L.", purpose: "Trains flams inside a moving sticking pattern rather than in isolation.", beginnerBpm: 55, intermediateBpm: 85, advancedBpm: 125, application: "Triplet-feel fills, 6/8 accenting.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "flam-tap", number: 22, name: "Flam Tap", category: "Flam", sticking: "", description: "A flam followed immediately by a tap on the same hand, alternating.", purpose: "Combines flam dynamics with a same-hand follow-up stroke.", beginnerBpm: 55, intermediateBpm: 85, advancedBpm: 125, application: "Groove embellishment, fill texture.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "flamacue", number: 23, name: "Flamacue", category: "Flam", sticking: "", description: "Four sixteenths and a final note: flam on the first, accent on the second note, flam on the last — lR >L R L lR.", purpose: "A classic rudimental phrase used as a complete fill on its own.", beginnerBpm: 50, intermediateBpm: 80, advancedBpm: 120, application: "Self-contained fill phrase.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "flam-paradiddle", number: 24, name: "Flam Paradiddle", category: "Flam", sticking: "", description: "A single paradiddle with a flam added to the first note.", purpose: "Combines flam dynamics with paradiddle sticking.", beginnerBpm: 50, intermediateBpm: 80, advancedBpm: 120, application: "Accented groove fills.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "single-flammed-mill", number: 25, name: "Single Flammed Mill", category: "Flam", sticking: "", description: "The \"mill\" sticking (R R L R) with a flam on the first note: lR R L R, rL L R L.", purpose: "Trains flam placement at the start of a fast single-stroke run.", beginnerBpm: 50, intermediateBpm: 80, advancedBpm: 120, application: "Fill entrances.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "flam-paradiddle-diddle", number: 26, name: "Flam Paradiddle-Diddle", category: "Flam", sticking: "", description: "A single paradiddle-diddle with a flam added to the first note.", purpose: "Combines flam dynamics with the paradiddle-diddle shape.", beginnerBpm: 50, intermediateBpm: 80, advancedBpm: 120, application: "Accented six-note linear fills.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "pataflafla", number: 27, name: "Pataflafla", category: "Flam", sticking: "", description: "A symmetrical flam pattern alternating flams between both hands.", purpose: "Advanced flam coordination between both hands.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Advanced solo vocabulary.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "swiss-army-triplet", number: 28, name: "Swiss Army Triplet", category: "Flam", sticking: "", description: "A flam, a tap with the same hand, then a single with the other hand: lR R L, lR R L. The right hand keeps the lead.", purpose: "Combines flam and triplet-feel single strokes.", beginnerBpm: 50, intermediateBpm: 80, advancedBpm: 120, application: "Triplet-feel fills, 12/8 vocabulary.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "inverted-flam-tap", number: 29, name: "Inverted Flam Tap", category: "Flam", sticking: "", description: "Flam, then a single with the hand that just played the grace note: lR L, rL R. The grace-note hand plays twice in a row.", purpose: "Trains flam placement off the primary downbeat.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Syncopated fill vocabulary.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "flam-drag", number: 30, name: "Flam Drag", category: "Flam", sticking: "", description: "An accented flam, a double stroke with the other hand, then a single: lR L L R, rL R R L.", purpose: "Combines both ornament types in one rudiment.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Advanced ornamentation.", notationCaveat: FLAM_DRAG_CAVEAT },
  // Drag Rudiments
  { id: "drag", number: 31, name: "Drag", category: "Drag", sticking: "", description: "Two quick, soft grace notes from one hand (a \"ruff\") before the main stroke on the other hand: llR, rrL.", purpose: "The foundation of every drag rudiment below.", beginnerBpm: 50, intermediateBpm: 80, advancedBpm: 125, application: "Accent emphasis, ratamacue construction.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "single-drag-tap", number: 32, name: "Single Drag Tap", category: "Drag", sticking: "", description: "Two eighth notes: a drag on the first, then an accented tap with the other hand: llR >L, rrL >R.", purpose: "Builds drag control with a clear soft-to-loud contrast.", beginnerBpm: 50, intermediateBpm: 80, advancedBpm: 120, application: "Groove embellishment.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "double-drag-tap", number: 33, name: "Double Drag Tap", category: "Drag", sticking: "", description: "Two drags on the same hand, then an accented tap with the other hand: llR llR >L.", purpose: "Extends drag density before resolving.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Extended fill texture.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "lesson-25", number: 34, name: "Lesson 25", category: "Drag", sticking: "", description: "A drag, then two singles, ending on an accent: llR L >R, rrL R >L.", purpose: "A staple rudimental practice phrase for drag control.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Rudimental etude practice.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "single-dragadiddle", number: 35, name: "Single Dragadiddle", category: "Drag", sticking: "", description: "A paradiddle whose first note is a bounced double (two 32nds, same hand): RR L R R, LL R L L.", purpose: "Combines a fast same-hand double with paradiddle sticking.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Advanced fill vocabulary.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "drag-paradiddle-1", number: 36, name: "Drag Paradiddle #1", category: "Drag", sticking: "", description: "An accented single, then a drag into a paradiddle figure: >R llR L R R, >L rrL R L L.", purpose: "Combines drag dynamics with the paradiddle shape.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Accented groove fills.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "drag-paradiddle-2", number: 37, name: "Drag Paradiddle #2", category: "Drag", sticking: "", description: "An accented single, then two drags into a paradiddle figure: >R llR llR L R R.", purpose: "Trains drag placement away from the downbeat.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Advanced fill vocabulary.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "single-ratamacue", number: 38, name: "Single Ratamacue", category: "Drag", sticking: "", description: "A drag into three singles, accent on the last: llR L R >L.", purpose: "Combines drag technique with single strokes into a complete phrase.", beginnerBpm: 45, intermediateBpm: 75, advancedBpm: 115, application: "Classic rudimental fill.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "double-ratamacue", number: 39, name: "Double Ratamacue", category: "Drag", sticking: "", description: "Two drags, then three singles with the accent on the last: llR llR L R >L.", purpose: "Raises the density and control demand of the single ratamacue.", beginnerBpm: 40, intermediateBpm: 70, advancedBpm: 110, application: "Advanced rudimental fill.", notationCaveat: FLAM_DRAG_CAVEAT },
  { id: "triple-ratamacue", number: 40, name: "Triple Ratamacue", category: "Drag", sticking: "", description: "Three drags, then three singles with the accent on the last: llR llR llR L R >L.", purpose: "The most demanding rudiment in the standard 40 — maximum drag density and control.", beginnerBpm: 40, intermediateBpm: 65, advancedBpm: 105, application: "Professional-level rudimental vocabulary.", notationCaveat: FLAM_DRAG_CAVEAT },
];

// Sticking always comes from the authoritative rudiment data (src/data/rudiments.ts),
// written PAS-style: lowercase = grace note(s), e.g. "lR L R rL R L".
export const RUDIMENTS: Rudiment[] = RUDIMENT_LIST.map((r) => ({
  ...r,
  sticking: getRudimentByNumber(r.number)?.sticking ?? r.sticking,
}));

export function getRudiment(id: string): Rudiment | undefined {
  return RUDIMENTS.find((r) => r.id === id);
}
