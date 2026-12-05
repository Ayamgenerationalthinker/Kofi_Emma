import { describe, expect, it } from "vitest";
import { getMethodProgress, getRudimentMethodRecord, recordMethodPractice, setStepLearned } from "./rudimentMethodService";
import { logFreePractice } from "./freePracticeService";
import { createUser } from "./profileService";
import { getProgressSummary } from "./progressService";
import { generateTodayLesson, startTodaySession } from "./practicePlannerService";
import { getDb } from "../lib/localDb";
import { migrate } from "../lib/storage/migrations";

describe("rudiment method progress", () => {
  it("starts at the first step and moves on as steps are learned", () => {
    expect(getMethodProgress("pas-16")).toEqual({ learned: 0, total: 7, nextStepId: "learn" });
    setStepLearned("pas-16", "learn", true);
    setStepLearned("pas-16", "accents", true);
    expect(getMethodProgress("pas-16")).toEqual({ learned: 2, total: 7, nextStepId: "inversions" });
    setStepLearned("pas-16", "accents", false);
    expect(getMethodProgress("pas-16").nextStepId).toBe("accents");
  });

  it("keeps the best tempo per exercise and ignores accidental taps of Play", () => {
    recordMethodPractice("pas-01", "pas-01:learn-r", 90, 40);
    recordMethodPractice("pas-01", "pas-01:learn-r", 80, 40);
    recordMethodPractice("pas-01", "pas-01:learn-r", 140, 1);
    const r = getRudimentMethodRecord("pas-01");
    expect(r.bestBpm["pas-01:learn-r"]).toBe(90);
    expect(r.practiceSeconds).toBe(80);
  });

  it("survives a reload from an older save without the new field", () => {
    expect(migrate({ schemaVersion: 4, user: null }).rudimentMethod).toEqual({});
  });
});

describe("free practice logging", () => {
  const seed = () =>
    createUser({ name: "Prince", experienceLevel: "BEGINNER", timezone: "Africa/Accra", morningOn: false, eveningOn: false, morningTime: "07:00", eveningTime: "19:00" });

  it("counts toward practice minutes and the streak without touching curriculum progress", () => {
    seed();
    const before = JSON.stringify(getDb().progress);
    expect(logFreePractice({ timezone: "Africa/Accra", seconds: 125 })).toBe(3);
    const summary = getProgressSummary("Africa/Accra");
    expect(summary.totalMinutesPracticed).toBe(3);
    expect(summary.streak.currentStreak).toBe(1);
    expect(JSON.stringify(getDb().progress)).toBe(before);
    expect(getDb().attempts).toHaveLength(0);
  });

  it("is never mistaken for today's planned lesson", () => {
    seed();
    logFreePractice({ timezone: "Africa/Accra", seconds: 300 });
    generateTodayLesson("Africa/Accra");
    const sessionId = startTodaySession("Africa/Accra");
    const started = getDb().sessions.find((s) => s.id === sessionId)!;
    expect(started.dailyLessonId).not.toBeNull();
    expect(getDb().sessions.filter((s) => s.dailyLessonId === null)[0].status).toBe("COMPLETED");
  });
});
