// Pure, framework/audio-free meter math.
// Drives beat grouping, accent placement, measure length, and the visualizer.

export type TimeSignature = "4/4" | "3/4" | "6/8" | "12/8" | "7/8";
export type Subdivision = "quarter" | "eighth" | "16th" | "triplet";
export type AccentType = "PRIMARY" | "SECONDARY" | "SOFT";

export interface MeterEvent {
  position: number;
  accentType: AccentType;
}

export interface MeterDefinition {
  timeSignature: TimeSignature;
  grouping: number[];
  totalSteps: number;
  /** "quarter-grid" for 4/4 and 3/4 (subdivision-selectable); "eighth" for compound/odd meters (fixed eighth-note pulse). */
  unitNoteValue: "quarter-grid" | "eighth";
}

export const COMPOUND_GROUPING_OPTIONS: Record<Exclude<TimeSignature, "4/4" | "3/4">, number[][]> = {
  "6/8": [[3, 3]],
  "12/8": [[3, 3, 3, 3]],
  "7/8": [
    [2, 2, 3],
    [2, 3, 2],
    [3, 2, 2],
  ],
};

const METER_TOTAL_UNITS: Record<TimeSignature, number> = { "4/4": 4, "3/4": 3, "6/8": 6, "12/8": 12, "7/8": 7 };

export function stepsPerBeat(subdivision: Subdivision): number {
  switch (subdivision) {
    case "16th":
      return 4;
    case "triplet":
      return 3;
    case "eighth":
      return 2;
    case "quarter":
    default:
      return 1;
  }
}

/** Builds a MeterDefinition. */
export function getMeterDefinition(timeSignature: TimeSignature, grouping?: number[]): MeterDefinition {
  if (timeSignature === "4/4") {
    return { timeSignature, grouping: [4], totalSteps: 4, unitNoteValue: "quarter-grid" };
  }
  if (timeSignature === "3/4") {
    return { timeSignature, grouping: [3], totalSteps: 3, unitNoteValue: "quarter-grid" };
  }
  const options = COMPOUND_GROUPING_OPTIONS[timeSignature];
  const total = METER_TOTAL_UNITS[timeSignature];
  const isValid = grouping && grouping.reduce((a, b) => a + b, 0) === total;
  const resolved = isValid ? grouping! : options[0];
  return { timeSignature, grouping: resolved, totalSteps: total, unitNoteValue: "eighth" };
}

/** The zero-indexed position where each group in `grouping` begins, e.g. [3,3] -> [0, 3]. */
export function groupStartPositions(grouping: number[]): number[] {
  const starts: number[] = [];
  let pos = 0;
  for (const g of grouping) {
    starts.push(pos);
    pos += g;
  }
  return starts;
}

/**
 * The full measure as a sequence of accent-typed positions.
 */
export function getMeasureStructure(meter: MeterDefinition, subdivision: Subdivision): MeterEvent[] {
  if (isSimpleMeter(meter.timeSignature)) {
    // Beat 1 is the strongest click, every other beat a medium click, and the
    // subdivisions in between are soft — so you always hear where the beats are.
    const spb = stepsPerBeat(subdivision);
    const beats = meter.timeSignature === "4/4" ? 4 : 3;
    return Array.from({ length: beats * spb }, (_, i) => ({
      position: i,
      accentType: i === 0 ? "PRIMARY" : i % spb === 0 ? "SECONDARY" : "SOFT",
    }));
  }
  const groupStarts = new Set(groupStartPositions(meter.grouping));
  return Array.from({ length: meter.totalSteps }, (_, i) => ({
    position: i,
    accentType: i === 0 ? "PRIMARY" : groupStarts.has(i) ? "SECONDARY" : "SOFT",
  }));
}

export function isSimpleMeter(ts: TimeSignature): boolean {
  return ts === "4/4" || ts === "3/4";
}

/**
 * What one BPM "beat" is in each meter, the way drummers count it:
 * 4/4 and 3/4 — the quarter note; 6/8 and 12/8 — the dotted quarter (one per
 * group of three eighths); 7/8 — the eighth note (its groups are uneven).
 */
export function beatUnitLabel(ts: TimeSignature): string {
  if (isSimpleMeter(ts)) return "quarter note";
  return ts === "7/8" ? "eighth note" : "dotted quarter";
}

/** The subdivision name to hand the audio engine so one BPM beat matches `beatUnitLabel`. */
export function engineSubdivisionFor(ts: TimeSignature, subdivision: Subdivision): string {
  if (isSimpleMeter(ts)) return subdivision;
  return ts === "7/8" ? "quarter" : "triplet";
}

/** Seconds per meter "unit" at a given BPM. */
export function getBeatDuration(bpm: number): number {
  return 60 / bpm;
}

/** Seconds per scheduled audio step at a given BPM. */
export function getSubdivisionDuration(bpm: number, meter: MeterDefinition, subdivision: Subdivision): number {
  if (meter.timeSignature === "7/8") return getBeatDuration(bpm);
  if (!isSimpleMeter(meter.timeSignature)) return getBeatDuration(bpm) / 3;
  return getBeatDuration(bpm) / stepsPerBeat(subdivision);
}

export function getAccentType(position: number, meter: MeterDefinition, subdivision: Subdivision): AccentType {
  const structure = getMeasureStructure(meter, subdivision);
  return structure[((position % structure.length) + structure.length) % structure.length]?.accentType ?? "SOFT";
}

export function getNextEvent(currentPosition: number, meter: MeterDefinition, subdivision: Subdivision): MeterEvent {
  const structure = getMeasureStructure(meter, subdivision);
  const nextPos = (currentPosition + 1) % structure.length;
  return structure[nextPos];
}

export function formatGroupingLabel(meter: MeterDefinition): string {
  return meter.timeSignature === "4/4" ? "4" : meter.timeSignature === "3/4" ? "3" : meter.grouping.join("+");
}

const SYLLABLES: Record<Subdivision, string[]> = {
  quarter: [""],
  eighth: ["", "&"],
  "16th": ["", "e", "&", "a"],
  triplet: ["", "trip", "let"],
};

export function formatCountLabel(meter: MeterDefinition, subdivision: Subdivision): string {
  if (isSimpleMeter(meter.timeSignature)) {
    const beats = meter.timeSignature === "4/4" ? 4 : 3;
    return Array.from({ length: beats }, (_, b) => SYLLABLES[subdivision].map((syl, i) => (i === 0 ? String(b + 1) : syl)).join(" ")).join("  ");
  }
  const structure = getMeasureStructure(meter, subdivision);
  const groupStarts = new Set(
    meter.timeSignature === "4/4" || meter.timeSignature === "3/4" ? [] : groupStartPositions(meter.grouping)
  );
  const parts: string[] = [];
  let current: string[] = [];
  for (let i = 0; i < structure.length; i++) {
    if (groupStarts.has(i) && current.length > 0) {
      parts.push(current.join(" "));
      current = [];
    }
    current.push(String(i + 1));
  }
  if (current.length) parts.push(current.join(" "));
  return parts.join(" | ");
}
