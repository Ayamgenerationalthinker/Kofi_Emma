import { describe, expect, it } from "vitest";
import { EXERCISES } from "./curriculum";
import { LESSON_SCORES, buildLessonPlayback, voiceFromDescription } from "./lessonScores";

const allExercises = EXERCISES;

describe("voiceFromDescription", () => {
  it.each([
    ["Bass Drum Right Foot", "kick"],
    ["HH = Bass Drum Left Foot", "kick"],
    ["Snare Drum (ghost notes)", "snare"],
    ["Cross-stick on snare rim", "crossStick"],
    ["Open Hi-Hat", "hihatOpen"],
    ["Stepped Hi-Hat (left foot)", "hihatPedal"],
    ["Closed Hi-Hat", "hihat"],
    ["Ride Bell (6:8 Timeline)", "rideBell"],
    ["Ride Cymbal", "ride"],
    ["Crash Cymbal", "crash"],
    ["Floor Tom", "tomLow"],
    ["Mid Tom", "tomMid"],
    ["High Tom", "tomHigh"],
    ["Rest", null],
  ])("%s → %s", (text, voice) => {
    expect(voiceFromDescription(text)).toBe(voice);
  });
});

describe("lesson playback", () => {
  it("every lesson produces playable drum hits", () => {
    for (const ex of allExercises) {
      const pb = buildLessonPlayback(ex);
      expect(pb.slots.length, ex.id).toBeGreaterThan(0);
      expect(pb.slots.some((s) => s.hits.length > 0), ex.id).toBe(true);
      expect(pb.lines.length, ex.id).toBeGreaterThan(0);
    }
  });

  it("every hand-written score belongs to a real lesson and fills whole bars", () => {
    for (const [id, score] of Object.entries(LESSON_SCORES)) {
      const ex = allExercises.find((e) => e.id === id);
      expect(ex, id).toBeDefined();
      const pb = buildLessonPlayback(ex!);
      const lengths = new Set(score.lines.map((l) => l.hits.length));
      expect(lengths.size, `${id} rows differ in length`).toBe(1);
      expect(pb.slots.length % (pb.notesPerBeat * pb.beatsPerBar), `${id} partial bar`).toBe(0);
      if (score.sticking) expect(score.sticking.split(" ").length, `${id} sticking length`).toBe(pb.slots.length);
      for (const l of score.lines) expect(l.hits, id).toMatch(/^[.xXgofFdDbB]+$/);
    }
  });

  it("K in a sticking pattern always plays the bass drum, never a click or snare", () => {
    for (const ex of allExercises) {
      if (LESSON_SCORES[ex.id]) continue;
      const tokens = ex.stickingPattern.split(/\s+/).filter(Boolean);
      const pb = buildLessonPlayback(ex);
      tokens.forEach((t, i) => {
        if (t === "K") expect(pb.slots[i].hits.map((h) => h.voice), `${ex.id}#${i}`).toEqual(["kick"]);
      });
    }
  });

  it("a basic rock groove plays hi-hat, snare on 2 and 4, kick on 1 and 3", () => {
    const pb = buildLessonPlayback(allExercises.find((e) => e.id === "S7-E01")!);
    expect(pb.slots.map((s) => s.hits.map((h) => h.voice).sort())).toEqual([
      ["hihat", "kick"],
      ["hihat", "snare"],
      ["hihat", "kick"],
      ["hihat", "snare"],
    ]);
  });

  it("open hi-hat marks play the open hi-hat sample", () => {
    const pb = buildLessonPlayback(allExercises.find((e) => e.id === "S7-E05")!);
    expect(pb.slots[7].hits.map((h) => h.voice)).toContain("hihatOpen");
  });
});

describe("rudiment accuracy spot checks (PAS)", () => {
  it("single and double drag tap accent the final tap, not the drag", () => {
    for (const id of ["S4-E07"]) {
      const pb = buildLessonPlayback(allExercises.find((e) => e.id === id)!);
      expect(pb.slots[0].ornament).toBe("drag");
      expect(pb.slots[0].accent).toBe(false);
      expect(pb.slots[1].accent).toBe(true);
    }
  });
});
