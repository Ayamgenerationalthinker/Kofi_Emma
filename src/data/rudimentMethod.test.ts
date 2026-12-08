import { describe, expect, it } from "vitest";
import { PAS_RUDIMENTS } from "./rudiments";
import { buildRudimentMethod, toNotes, type MethodStep } from "./rudimentMethod";

const byName = (name: string) => PAS_RUDIMENTS.find((r) => r.name.startsWith(name))!;
const step = (steps: MethodStep[], id: string) => steps.find((s) => s.id === id);
const hands = (ex: { slots: { limb?: string }[] }) => ex.slots.map((s) => s.limb ?? "-").join("");

describe("toNotes", () => {
  it("folds a flam's grace stroke into the main note instead of giving it its own beat", () => {
    const notes = toNotes(byName("Flam Tap").strokes); // ᶠL R> R ᶠR L> L
    expect(notes.map((n) => n.hand).join("")).toBe("RRLL");
    expect(notes.map((n) => n.ornament ?? "-")).toEqual(["flam", "-", "flam", "-"]);
  });

  it("folds a drag's two grace strokes into ONE drag ornament", () => {
    const notes = toNotes(byName("Single Ratamacue").strokes).filter((n) => !n.rest); // ʳL ʳL R L R L>
    expect(notes.map((n) => n.hand).join("")).toBe("RLRL");
    expect(notes[0].ornament).toBe("drag");
    expect(notes.filter((n) => n.ornament).length).toBe(1);
  });

  it("gives flam paradiddle-diddle exactly 6 notes — one sextuplet beat", () => {
    expect(toNotes(byName("Flam Paradiddle-Diddle").strokes)).toHaveLength(6);
  });
});

describe("buildRudimentMethod", () => {
  it("builds a playable method for all 40 rudiments", () => {
    for (const r of PAS_RUDIMENTS) {
      const steps = buildRudimentMethod(r);
      expect(steps.length, r.name).toBeGreaterThanOrEqual(5);
      expect(steps[0].id).toBe("learn");
      expect(steps[steps.length - 1].id).toBe("fills");
      for (const s of steps) {
        expect(s.exercises.length, `${r.name} ${s.id}`).toBeGreaterThan(0);
        for (const ex of s.exercises) {
          expect(ex.slots.length % ex.notesPerBeat, `${ex.id} ends mid-beat`).toBe(0);
          expect(ex.slots.length, ex.id).toBeLessThanOrEqual(96);
          expect(ex.startBpm).toBeLessThanOrEqual(ex.targetBpm);
          expect(ex.startBpm).toBeGreaterThanOrEqual(40);
          expect(ex.targetBpm).toBeLessThanOrEqual(180);
        }
      }
    }
  });

  it("gives every exercise a unique id", () => {
    const ids = PAS_RUDIMENTS.flatMap((r) => buildRudimentMethod(r).flatMap((s) => s.exercises.map((e) => e.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("produces the three paradiddle inversions, right hand leading", () => {
    const inv = step(buildRudimentMethod(byName("Single Paradiddle")), "inversions")!;
    // Double on notes 1-2, 2-3, and 4-into-1 (the double that crosses the beat).
    expect(inv.exercises.map((e) => hands(e).slice(0, 8))).toEqual(["RLLRLRRL", "RRLRLLRL", "RLRLLRLR"]);
  });

  it("skips inversions for single strokes (every rotation is just the other hand leading)", () => {
    expect(step(buildRudimentMethod(byName("Single Stroke Roll")), "inversions")).toBeUndefined();
  });

  it("accent drills put exactly one accent per beat on the chosen partial", () => {
    const acc = step(buildRudimentMethod(byName("Double Stroke Open Roll")), "accents")!;
    const onE = acc.exercises.find((e) => e.title.includes('"e"'))!;
    onE.slots.forEach((s, i) => expect(!!s.accent).toBe(i % 4 === 1));
  });

  it("offers triplet/sextuplet versions of 16th-note rudiments for 6/8 and 12/8", () => {
    const titles = step(buildRudimentMethod(byName("Single Paradiddle")), "rhythms")!.exercises.map((e) => e.title);
    expect(titles).toEqual(["As 8th notes", "As triplets", "As sextuplets"]);
  });

  it("keeps an uneven sticking looping back to beat 1 (drag paradiddle #2's 10 slots as triplets = 10 beats)", () => {
    const rhythm = step(buildRudimentMethod(byName("Drag Paradiddle #2")), "rhythms")!;
    const triplets = rhythm.exercises.find((e) => e.notesPerBeat === 3)!;
    expect(triplets.slots).toHaveLength(30);
  });

  it("rests stay silent: the five stroke roll releases on beat 2 then waits", () => {
    const learn = step(buildRudimentMethod(byName("Five Stroke Roll")), "learn")!.exercises[0];
    expect(learn.slots.map((s) => (s.hits.length ? (s.accent ? ">" : "x") : "_")).join("")).toBe("xxxx>___");
  });

  it("every rudiment's basic loop is a whole number of beats", () => {
    for (const r of PAS_RUDIMENTS) {
      const learn = step(buildRudimentMethod(r), "learn")!.exercises[0];
      expect(learn.slots.length % learn.notesPerBeat, r.name).toBe(0);
    }
  });

  it("paradiddle groove: backbeat on 2 and 4, bass drum on 1 and 3, left hand ghosted", () => {
    const groove = step(buildRudimentMethod(byName("Single Paradiddle")), "grooves")!.exercises[0];
    const at = (i: number) => groove.slots[i].hits;
    expect(at(4)).toEqual([{ voice: "snare", level: 1 }]);
    expect(at(12)).toEqual([{ voice: "snare", level: 1 }]);
    expect(at(0).some((h) => h.voice === "kick")).toBe(true);
    expect(at(8).some((h) => h.voice === "kick")).toBe(true);
    const leftGhosts = groove.slots.filter((s, i) => s.limb === "L" && i % 4 !== 0);
    expect(leftGhosts.every((s) => s.hits[0].voice === "snare" && s.hits[0].level < 0.3)).toBe(true);
  });

  it("linear exercise never has two limbs hitting together", () => {
    const linear = step(buildRudimentMethod(byName("Single Paradiddle-Diddle")), "kit")!.exercises.find((e) => e.id.endsWith("kit-linear"))!;
    linear.slots.forEach((s) => expect(s.hits).toHaveLength(1));
    expect(linear.slots.some((s) => s.limb === "K")).toBe(true);
  });

  it("fills: two bars, crash on beat 1, fill occupies exactly the last N beats", () => {
    const fills = step(buildRudimentMethod(byName("Six Stroke Roll")), "fills")!;
    for (const [i, beats] of [1, 2, 4].entries()) {
      const ex = fills.exercises[i];
      const npb = ex.notesPerBeat;
      expect(ex.slots).toHaveLength(npb * 8);
      expect(ex.slots[0].hits.some((h) => h.voice === "crash")).toBe(true);
      const fromRudiment = ex.slots.map((s) => s.fromRudiment);
      expect(fromRudiment.lastIndexOf(false)).toBe(npb * 8 - beats * npb - 1);
    }
  });

  it("drops grooves and inversions for the buzz roll", () => {
    const ids = buildRudimentMethod(byName("Multiple Bounce Roll")).map((s) => s.id);
    expect(ids).not.toContain("grooves");
    expect(ids).not.toContain("inversions");
  });
});
