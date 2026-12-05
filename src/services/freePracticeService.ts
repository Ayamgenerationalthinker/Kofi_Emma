// Free practice outside the curriculum (Shed, Rudiments School, Tempo
// Builder, Call & Response, Double Bass School). It counts toward practice
// minutes and the daily streak, but it is NOT a curriculum attempt: it never
// touches exercise progress or mastery, and it never invents an accuracy
// score the player didn't earn.
//
// Stored as a COMPLETED session with `dailyLessonId: null`, which is how the
// planner tells it apart from today's planned lesson.

import { mutate, newId } from "../lib/localDb";
import { todayKey } from "../lib/dates";
import { checkAndUnlockAchievements } from "./achievementService";

export interface FreePracticeInput {
  timezone: string;
  /** Seconds actually practised; rounded up to whole minutes (minimum 1). */
  seconds: number;
}

/** Records free practice. Returns the minutes credited. */
export function logFreePractice({ timezone, seconds }: FreePracticeInput): number {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  const nowIso = new Date().toISOString();
  mutate((db) => {
    db.sessions.push({
      id: newId(),
      date: todayKey(timezone),
      status: "COMPLETED",
      totalMinutes: minutes,
      startedAt: new Date(Date.now() - seconds * 1000).toISOString(),
      completedAt: nowIso,
      dailyLessonId: null,
    });
  });
  checkAndUnlockAchievements(timezone);
  return minutes;
}
