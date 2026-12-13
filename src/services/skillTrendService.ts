// How your drumming skills change week by week — built only from what you
// actually did, never an invented number. A week with no relevant practice
// shows no point (a gap), not a zero.
//
//  Timing        — your Timing Coach takes: the average "on time" score (%),
//                  measured from the microphone. Also reports how spread out
//                  your hits were (± ms), the number a teacher listens for.
//  Speed         — your logged attempts: the clean tempo you reached as a %
//                  of each lesson's target tempo (capped at 100).
//  Independence  — logged accuracy (%) on lessons where your limbs play
//                  different parts at once: coordination, double bass, 6/8
//                  and highlife, and every groove/fill lesson whose drum score
//                  has three or more instruments.
//  Groove        — logged accuracy (%) on groove, fill, phrasing, dynamics and
//                  church-playing lessons, and every lesson with a full kit score.

import { EXERCISES } from "../data/curriculum";
import { LESSON_SCORES } from "../data/lessonScores";
import type { AttemptRecord } from "../lib/storage/types";
import type { TimingSession } from "../lib/timingStore";

export type TrendSkill = "Timing" | "Speed" | "Independence" | "Groove";
export const TREND_SKILLS: TrendSkill[] = ["Timing", "Speed", "Independence", "Groove"];

export const SKILL_EXPLANATION: Record<TrendSkill, string> = {
  Timing: "How close your hits land to the click, measured by the Timing Coach.",
  Speed: "The clean tempo you reach, as a share of each lesson's target tempo.",
  Independence: "Accuracy on lessons where each limb plays its own part.",
  Groove: "Accuracy on grooves, fills and playing with the band.",
};

const INDEPENDENCE_CATEGORIES = new Set(["COORDINATION", "DOUBLE_BASS", "AFRICAN_GOSPEL", "SIX_EIGHT", "TWELVE_EIGHT"]);
const GROOVE_CATEGORIES = new Set([
  "GROOVE",
  "APPLICATION",
  "PHRASING",
  "FILLS",
  "DYNAMICS",
  "TRANSITIONS",
  "TRANSITION",
  "AFRICAN_GOSPEL",
  "CHURCH_MUSICIANSHIP",
  "PERFORMANCE",
  "HIGH_LIFE",
  "PRAISE",
  "WORSHIP",
]);

const EXERCISE_BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

/** Does this lesson train independence (limbs playing different parts at once)? */
export function trainsIndependence(exerciseId: string): boolean {
  const ex = EXERCISE_BY_ID.get(exerciseId);
  if (!ex) return false;
  if (INDEPENDENCE_CATEGORIES.has(ex.category)) return true;
  const score = LESSON_SCORES[exerciseId];
  return !!score && score.lines.length >= 3;
}

/** Groove lessons: groove/fill/church categories, plus every lesson with a full kit score (levels 6–10). */
export function trainsGroove(exerciseId: string): boolean {
  const ex = EXERCISE_BY_ID.get(exerciseId);
  return !!ex && (GROOVE_CATEGORIES.has(ex.category) || exerciseId in LESSON_SCORES);
}

export interface WeekPoint {
  /** Monday of the week, YYYY-MM-DD (local time). */
  weekStart: string;
  /** Short label, e.g. "8 Dec". */
  label: string;
  /** 0–100, or null when there was nothing to measure that week. */
  value: number | null;
  /** How many attempts/takes the value is based on. */
  samples: number;
}

export interface SkillTrend {
  skill: TrendSkill;
  weeks: WeekPoint[];
  /** Most recent week with data. */
  latest: number | null;
  /** Change from the first week with data in the window to the latest (points), or null with < 2 weeks of data. */
  change: number | null;
  /** Extra detail for the latest week (e.g. "±18 ms spread", "best 96 BPM"). */
  detail: string | null;
  totalSamples: number;
}

function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - day);
  return x;
}

function key(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function weekStarts(now: Date, count: number): Date[] {
  const thisWeek = startOfWeek(now);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(thisWeek);
    d.setDate(d.getDate() - 7 * (count - 1 - i));
    return d;
  });
}

function bucket<T>(items: T[], at: (t: T) => string, starts: Date[]): T[][] {
  const out: T[][] = starts.map(() => []);
  const ends = starts.map((s) => {
    const e = new Date(s);
    e.setDate(e.getDate() + 7);
    return e;
  });
  for (const it of items) {
    const t = new Date(at(it));
    for (let i = 0; i < starts.length; i++) {
      if (t >= starts[i] && t < ends[i]) {
        out[i].push(it);
        break;
      }
    }
  }
  return out;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function finish(skill: TrendSkill, starts: Date[], values: (number | null)[], samples: number[], detail: string | null): SkillTrend {
  const weeks: WeekPoint[] = starts.map((s, i) => ({
    weekStart: key(s),
    label: `${s.getDate()} ${MONTHS[s.getMonth()]}`,
    value: values[i] === null ? null : Math.round(values[i] as number),
    samples: samples[i],
  }));
  const withData = weeks.filter((w) => w.value !== null);
  const latest = withData.length ? withData[withData.length - 1].value : null;
  const change = withData.length >= 2 ? (latest as number) - (withData[0].value as number) : null;
  return { skill, weeks, latest, change, detail, totalSamples: samples.reduce((a, b) => a + b, 0) };
}

export function buildSkillTrends(
  attempts: AttemptRecord[],
  timingSessions: TimingSession[],
  now: Date = new Date(),
  weekCount = 8
): SkillTrend[] {
  const starts = weekStarts(now, weekCount);

  // Timing — measured by the microphone.
  const timingWeeks = bucket(timingSessions, (s) => s.at, starts);
  const lastTimingWeek = [...timingWeeks].reverse().find((w) => w.length > 0);
  const timing = finish(
    "Timing",
    starts,
    timingWeeks.map((w) => mean(w.map((s) => s.accuracyPercent))),
    timingWeeks.map((w) => w.length),
    lastTimingWeek ? `±${Math.round(mean(lastTimingWeek.map((s) => s.consistencyMs)) as number)} ms spread` : null
  );

  // Speed — clean tempo against each lesson's own target.
  const known = attempts.filter((a) => EXERCISE_BY_ID.has(a.exerciseId) && a.cleanBpm > 0);
  const attemptWeeks = bucket(known, (a) => a.createdAt, starts);
  const speedRatio = (a: AttemptRecord) => {
    const target = EXERCISE_BY_ID.get(a.exerciseId)!.targetBpm;
    return Math.min(100, (a.cleanBpm / target) * 100);
  };
  const lastSpeedWeek = [...attemptWeeks].reverse().find((w) => w.length > 0);
  const speed = finish(
    "Speed",
    starts,
    attemptWeeks.map((w) => mean(w.map(speedRatio))),
    attemptWeeks.map((w) => w.length),
    lastSpeedWeek ? `best clean ${Math.max(...lastSpeedWeek.map((a) => a.cleanBpm))} BPM` : null
  );

  const accuracyTrend = (skill: TrendSkill, test: (id: string) => boolean) => {
    const weeks = attemptWeeks.map((w) => w.filter((a) => test(a.exerciseId)));
    return finish(
      skill,
      starts,
      weeks.map((w) => mean(w.map((a) => a.accuracy))),
      weeks.map((w) => w.length),
      null
    );
  };

  return [timing, speed, accuracyTrend("Independence", trainsIndependence), accuracyTrend("Groove", trainsGroove)];
}

/** The skill to work on next: the lowest latest score, or a skill with no data yet. */
export function skillToWorkOn(trends: SkillTrend[]): SkillTrend | null {
  const empty = trends.find((t) => t.latest === null);
  if (empty) return empty;
  return trends.reduce<SkillTrend | null>((low, t) => (low === null || (t.latest ?? 0) < (low.latest ?? 0) ? t : low), null);
}

/** A lesson you can open now that trains this skill (first one not yet mastered). */
export function lessonForSkill(skill: TrendSkill, isOpen: (id: string) => boolean, isMastered: (id: string) => boolean) {
  if (skill === "Timing") return null; // Timing goes to the Timing Coach.
  const fits = (id: string) =>
    skill === "Independence" ? trainsIndependence(id) : skill === "Groove" ? trainsGroove(id) : true;
  return EXERCISES.find((e) => fits(e.id) && isOpen(e.id) && !isMastered(e.id)) ?? null;
}
