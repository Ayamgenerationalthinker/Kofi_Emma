import { describe, expect, it } from "vitest";
import { buildSkillTrends, lessonForSkill, skillToWorkOn, trainsIndependence, trainsGroove } from "./skillTrendService";
import type { AttemptRecord } from "../lib/storage/types";
import type { TimingSession } from "../lib/timingStore";
import { EXERCISES } from "../data/curriculum";

const now = new Date(2026, 11, 13, 12); // Sun 13 Dec 2026
function attempt(exerciseId: string, daysAgo: number, cleanBpm: number, accuracy: number): AttemptRecord {
  const d = new Date(now);
  d.setDate(d.getDate() - daysAgo);
  return {
    id: `${exerciseId}-${daysAgo}`,
    clientAttemptId: `${exerciseId}-${daysAgo}`,
    exerciseId,
    sessionId: null,
    targetBpm: cleanBpm,
    cleanBpm,
    maximumBpm: null,
    accuracy,
    durationMinutes: 10,
    perceivedDifficulty: 3,
    notes: null,
    result: "CLEAN" as AttemptRecord["result"],
    recommendation: "",
    createdAt: d.toISOString(),
  };
}
function take(daysAgo: number, accuracyPercent: number, consistencyMs = 20): TimingSession {
  const d = new Date(now);
  d.setDate(d.getDate() - daysAgo);
  return { id: String(daysAgo), at: d.toISOString(), bpm: 80, notesPerBeat: 2, bars: 8, accuracyPercent, meanOffsetMs: 5, consistencyMs, driftMs: 0, missedNotes: 0 };
}

describe("skill trends", () => {
  it("classifies lessons: a multi-limb groove trains independence and groove; a rudiment trains neither", () => {
    expect(trainsIndependence("S7-E01")).toBe(true);
    expect(trainsGroove("S7-E01")).toBe(true);
    const rudiment = EXERCISES.find((e) => e.category === "RUDIMENT")!;
    expect(trainsIndependence(rudiment.id)).toBe(false);
    expect(trainsGroove(rudiment.id)).toBe(false);
  });

  it("returns 8 weeks per skill with gaps (null), never invented zeros", () => {
    const trends = buildSkillTrends([], [], now);
    expect(trends.map((t) => t.skill)).toEqual(["Timing", "Speed", "Independence", "Groove"]);
    for (const t of trends) {
      expect(t.weeks).toHaveLength(8);
      expect(t.weeks.every((w) => w.value === null)).toBe(true);
      expect(t.latest).toBeNull();
    }
  });

  it("timing comes from Timing Coach takes and shows the change over the weeks", () => {
    const [timing] = buildSkillTrends([], [take(30, 70, 30), take(1, 85, 18), take(2, 87, 22)], now);
    expect(timing.latest).toBe(86);
    expect(timing.change).toBe(16);
    expect(timing.detail).toBe("±20 ms spread");
  });

  it("speed is clean tempo as a share of the lesson's target tempo, capped at 100", () => {
    const ex = EXERCISES.find((e) => e.id === "S7-E01")!;
    const trends = buildSkillTrends([attempt("S7-E01", 0, ex.targetBpm / 2, 90), attempt("S7-E01", 1, ex.targetBpm * 2, 90)], [], now);
    expect(trends[1].latest).toBe(75); // mean of 50 and 100
  });

  it("independence and groove use logged accuracy on the right lessons only", () => {
    const rudiment = EXERCISES.find((e) => e.category === "RUDIMENT")!;
    const trends = buildSkillTrends([attempt("S7-E01", 0, 80, 70), attempt(rudiment.id, 0, 80, 100)], [], now);
    expect(trends[2].latest).toBe(70);
    expect(trends[3].latest).toBe(70);
  });

  it("suggests the skill with no data first, and a lesson to practise it", () => {
    expect(skillToWorkOn(buildSkillTrends([attempt("S7-E01", 0, 80, 70)], [], now))?.skill).toBe("Timing");
    const trends = buildSkillTrends([attempt("S7-E01", 0, 80, 70)], [take(0, 90)], now);
    expect(skillToWorkOn(trends)?.skill).toBe("Independence"); // lowest: 70 (ties go to the first)
    const lesson = lessonForSkill("Groove", () => true, () => false);
    expect(lesson && trainsGroove(lesson.id)).toBe(true);
  });
});
