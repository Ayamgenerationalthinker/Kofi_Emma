// Static, curated achievement definitions — the "what counts and why" is
// data, not scattered UI logic. The actual unlock conditions live in
// achievementService.ts, evaluated against real practice data; this file
// only describes what each achievement means to the user.

export type AchievementId =
  | "first_practice"
  | "first_groove"
  | "first_clean_bpm"
  | "practice_3_days"
  | "streak_7"
  | "streak_30"
  | "level_0_complete"
  | "level_1_complete"
  | "level_2_complete"
  | "level_3_complete"
  | "clean_bpm_60"
  | "clean_bpm_80"
  | "clean_bpm_100"
  | "clean_bpm_120"
  | "clean_bpm_140";

export type AchievementCategory = "MILESTONE" | "CONSISTENCY" | "LEVEL" | "TEMPO";

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  category: AchievementCategory;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { id: "first_practice", title: "First practice", description: "Complete your first practice session.", category: "MILESTONE" },
  { id: "first_groove", title: "First lesson", description: "Finish your first lesson.", category: "MILESTONE" },
  { id: "first_clean_bpm", title: "First score", description: "Save how you did after practising for the first time.", category: "MILESTONE" },
  { id: "practice_3_days", title: "Building the habit", description: "Practise on 3 different days.", category: "CONSISTENCY" },
  { id: "streak_7", title: "One week", description: "Practise 7 days in a row.", category: "CONSISTENCY" },
  { id: "streak_30", title: "One month", description: "Practise 30 days in a row.", category: "CONSISTENCY" },
  { id: "level_0_complete", title: "Level 0 done", description: "Finish every lesson in Level 0.", category: "LEVEL" },
  { id: "level_1_complete", title: "Level 1 done", description: "Finish every lesson in Level 1.", category: "LEVEL" },
  { id: "level_2_complete", title: "Level 2 done", description: "Finish every lesson in Level 2.", category: "LEVEL" },
  { id: "level_3_complete", title: "Level 3 done", description: "Finish every lesson in Level 3.", category: "LEVEL" },
  { id: "clean_bpm_60", title: "60 BPM", description: "Play a lesson at 60 BPM or faster with no mistakes.", category: "TEMPO" },
  { id: "clean_bpm_80", title: "80 BPM", description: "Play a lesson at 80 BPM or faster with no mistakes.", category: "TEMPO" },
  { id: "clean_bpm_100", title: "100 BPM", description: "Play a lesson at 100 BPM or faster with no mistakes.", category: "TEMPO" },
  { id: "clean_bpm_120", title: "120 BPM", description: "Play a lesson at 120 BPM or faster with no mistakes.", category: "TEMPO" },
  { id: "clean_bpm_140", title: "140 BPM", description: "Play a lesson at 140 BPM or faster with no mistakes.", category: "TEMPO" },
];

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievementDefinition(id: string): AchievementDefinition | undefined {
  return BY_ID.get(id as AchievementId);
}
