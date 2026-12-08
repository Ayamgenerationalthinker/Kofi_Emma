import { EXERCISES, getPhase, type CurriculumExercise } from "../data/curriculum";
import { getDb, mutate, newId } from "../lib/localDb";
import { getNextAvailableExercise, ensureProgressInitialized } from "./curriculumService";
import { buildBpmLadder } from "./bpmProgressionService";
import { todayKey, yesterdayKey } from "../lib/dates";
import type { DailyLesson, LessonPart } from "../lib/types";

/** Was yesterday's planned session left uncompleted? Drives the recovery-session branch. */
function wasYesterdayMissed(timezone: string): boolean {
  const yKey = yesterdayKey(timezone);
  // Only the planned lesson counts here, not free practice (dailyLessonId null).
  const session = getDb().sessions.find((s) => s.date === yKey && s.dailyLessonId !== null);
  if (!session) return false;
  return session.status !== "COMPLETED";
}

/** Pure read: returns today's lesson if it has already been generated, without ever mutating the store. Safe to call from a `useLocalDb` selector. */
export function readTodayLesson(timezone: string): DailyLesson | null {
  const dateKey = todayKey(timezone);
  const existing = getDb().dailyLessons[dateKey];
  if (!existing) return null;
  const phase = getPhase(existing.phaseId);
  return {
    date: dateKey,
    totalMinutes: existing.totalMinutes,
    phaseTitle: phase?.title ?? "",
    wasRecoverySession: existing.wasRecoverySession,
    lessonParts: existing.lessonParts,
    coachMessage: buildCoachMessage(existing.wasRecoverySession),
  };
}

/** Side-effecting: generates and persists today's lesson if it doesn't exist yet. Call from a useEffect, never from a selector. */
export function generateTodayLesson(timezone: string): DailyLesson {
  ensureProgressInitialized();
  const dateKey = todayKey(timezone);

  const existing = getDb().dailyLessons[dateKey];
  if (existing) {
    const phase = getPhase(existing.phaseId);
    return {
      date: dateKey,
      totalMinutes: existing.totalMinutes,
      phaseTitle: phase?.title ?? "",
      wasRecoverySession: existing.wasRecoverySession,
      lessonParts: existing.lessonParts,
      coachMessage: buildCoachMessage(existing.wasRecoverySession),
    };
  }

  const current = getNextAvailableExercise();
  if (!current) {
    throw new Error("No available exercise found. The curriculum failed to initialize.");
  }
  const currentExercise = current.exercise;
  const isRecovery = wasYesterdayMissed(timezone);

  // A teacher's session: warm up on something you already know, learn today's
  // lesson (listen, then play along, then on your own), review older material,
  // then push the tempo on today's lesson. Every part says exactly what it is.
  const db = getDb();
  const mastered = EXERCISES.filter((e) => db.progress[e.id]?.status === "MASTERED" && e.id !== currentExercise.id).sort(
    (a, b) => (b.phaseNumber !== a.phaseNumber ? b.phaseNumber - a.phaseNumber : b.sortOrder - a.sortOrder)
  );
  const slowBpm = (e: CurriculumExercise, share: number) => Math.max(e.minimumBpm, Math.round(e.targetBpm * share));

  const warmUp = mastered[0] ?? currentExercise;
  const part1: LessonPart = {
    part: 1,
    title: mastered[0] ? "Warm-up: your last lesson" : "Warm-up: slow and relaxed",
    duration: 8,
    exerciseId: warmUp.id,
    exerciseName: warmUp.name,
    instructions: `${isRecovery ? "Recovery day — take it easy. " : ""}Play slowly with a relaxed grip and loose shoulders. Every stroke the same height unless it's written as an accent. Don't push the tempo yet.`,
    sticking: warmUp.stickingPattern,
    targetBpm: slowBpm(warmUp, 0.7),
    category: "TECHNIQUE",
  };

  const part2: LessonPart = {
    part: 2,
    title: "Today's lesson",
    duration: 15,
    exerciseId: currentExercise.id,
    exerciseName: currentExercise.name,
    instructions: `Listen to it first with the drums on. Then play along with the drums. Then switch the drums off and play it with just the click. ${currentExercise.techniqueNotes}`,
    sticking: currentExercise.stickingPattern,
    targetBpm: slowBpm(currentExercise, 0.8),
    category: currentExercise.category,
  };

  const review = mastered[1] ?? mastered[0];
  const part3: LessonPart = review
    ? {
        part: 3,
        title: "Review",
        duration: 10,
        exerciseId: review.id,
        exerciseName: review.name,
        instructions: `Keep older material clean. Play it at its target tempo with the drums off — if it isn't clean, slow down until it is. ${review.techniqueNotes}`,
        sticking: review.stickingPattern,
        targetBpm: review.targetBpm,
        category: review.category,
      }
    : {
        part: 3,
        title: "Play it on your own",
        duration: 10,
        exerciseId: currentExercise.id,
        exerciseName: currentExercise.name,
        instructions: "Drums off, click on. Play today's lesson without any help for a full minute at a time. Count out loud.",
        sticking: currentExercise.stickingPattern,
        targetBpm: slowBpm(currentExercise, 0.8),
        category: currentExercise.category,
      };

  const recentAttempts = getDb()
    .attempts.filter((a) => a.exerciseId === currentExercise.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);
  const recentAccuracyDropped = recentAttempts.length >= 2 && recentAttempts[0].accuracy < recentAttempts[1].accuracy - 5;
  const baseCleanBpm = current.progress.cleanBpm > 0 ? current.progress.cleanBpm : currentExercise.minimumBpm;
  const ladder = buildBpmLadder({ cleanBpm: baseCleanBpm, recentAccuracyDropped, maximumBpm: currentExercise.maximumBpm });
  const part4: LessonPart = {
    part: 4,
    title: "Tempo ladder",
    duration: 10,
    exerciseId: currentExercise.id,
    exerciseName: currentExercise.name,
    instructions: `Climb the tempo ladder: ${ladder.join(" -> ")} BPM. Spend 30-60 seconds per step. Drop back one step immediately if it stops being clean.`,
    sticking: currentExercise.stickingPattern,
    targetBpm: ladder[ladder.length - 1],
    category: "SPEED",
  };

  const lessonParts = [part1, part2, part3, part4];
  const totalMinutes = lessonParts.reduce((sum, p) => sum + p.duration, 0);
  const dailyLessonId = newId();
  const nowIso = new Date().toISOString();

  mutate((db) => {
    db.dailyLessons[dateKey] = {
      id: dailyLessonId,
      date: dateKey,
      totalMinutes,
      phaseId: currentExercise.phaseId,
      wasRecoverySession: isRecovery,
      lessonParts,
      createdAt: nowIso,
    };
    db.sessions.push({
      id: newId(),
      date: dateKey,
      status: "PLANNED",
      totalMinutes,
      startedAt: null,
      completedAt: null,
      dailyLessonId,
    });
  });

  const phase = getPhase(currentExercise.phaseId);

  return {
    date: dateKey,
    totalMinutes,
    phaseTitle: phase?.title ?? "",
    wasRecoverySession: isRecovery,
    lessonParts,
    coachMessage: buildCoachMessage(isRecovery),
  };
}

function buildCoachMessage(isRecovery: boolean): string {
  if (isRecovery) {
    return "Yesterday's session was missed. Today's plan includes a short recovery review before moving forward — the curriculum stays exactly where you left it.";
  }
  return "Today's lesson is ready. Clean first. Fast later.";
}

/** Starts (or resumes) today's already-planned session, returning its id. */
export function startTodaySession(timezone: string): string {
  generateTodayLesson(timezone); // ensures today's session row exists
  const dateKey = todayKey(timezone);
  const session = getDb().sessions.find((s) => s.date === dateKey && s.dailyLessonId !== null);
  if (!session) throw new Error("Today's practice session could not be found.");

  mutate((db) => {
    const s = db.sessions.find((s) => s.id === session.id)!;
    s.status = "IN_PROGRESS";
    s.startedAt = s.startedAt ?? new Date().toISOString();
  });

  return session.id;
}

export function completeSession(sessionId: string, totalMinutes?: number): void {
  mutate((db) => {
    const session = db.sessions.find((s) => s.id === sessionId);
    if (!session) return;
    session.status = "COMPLETED";
    session.completedAt = new Date().toISOString();
    if (totalMinutes) session.totalMinutes = totalMinutes;
  });
}
