// Progress through each rudiment's method. Content comes from
// src/data/rudimentMethod.ts; this file only reads and writes the player's
// own state (`LocalDbShape.rudimentMethod`).

import { getDb, mutate } from "../lib/localDb";
import type { RudimentMethodRecord } from "../lib/storage/types";
import { buildRudimentMethod, getRudimentDefinition, type MethodStepId } from "../data/rudimentMethod";

function empty(rudimentId: string): RudimentMethodRecord {
  return { rudimentId, completedSteps: {}, bestBpm: {}, practiceSeconds: 0, updatedAt: new Date(0).toISOString() };
}

export function getRudimentMethodRecord(rudimentId: string): RudimentMethodRecord {
  return getDb().rudimentMethod[rudimentId] ?? empty(rudimentId);
}

function update(rudimentId: string, change: (r: RudimentMethodRecord) => void): void {
  mutate((db) => {
    const record = db.rudimentMethod[rudimentId] ?? empty(rudimentId);
    change(record);
    record.updatedAt = new Date().toISOString();
    db.rudimentMethod[rudimentId] = record;
  });
}

export function setStepLearned(rudimentId: string, stepId: MethodStepId, learned: boolean): void {
  update(rudimentId, (r) => {
    if (learned) r.completedSteps[stepId] = r.completedSteps[stepId] ?? new Date().toISOString();
    else delete r.completedSteps[stepId];
  });
}

/** Adds practice time on one exercise and keeps the highest tempo it was played at. */
export function recordMethodPractice(rudimentId: string, exerciseId: string, bpm: number, seconds: number): void {
  if (seconds < 3) return;
  update(rudimentId, (r) => {
    r.practiceSeconds += Math.round(seconds);
    r.bestBpm[exerciseId] = Math.max(r.bestBpm[exerciseId] ?? 0, Math.round(bpm));
  });
}

export interface MethodProgress {
  learned: number;
  total: number;
  /** The first step not yet learned — where a teacher would start you today. */
  nextStepId: MethodStepId | null;
}

export function getMethodProgress(rudimentId: string): MethodProgress {
  const rudiment = getRudimentDefinition(rudimentId);
  if (!rudiment) return { learned: 0, total: 0, nextStepId: null };
  const ids = buildRudimentMethod(rudiment).map((s) => s.id);
  const done = getRudimentMethodRecord(rudimentId).completedSteps;
  return {
    learned: ids.filter((id) => done[id]).length,
    total: ids.length,
    nextStepId: ids.find((id) => !done[id]) ?? null,
  };
}
