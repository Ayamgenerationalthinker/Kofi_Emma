import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Drum,
  Footprints,
  ChevronDown,
  ChevronRight,
  Lock,
  CheckCircle2,
  Play,
  Flame,
  ArrowRight,
} from "lucide-react";
import { useLocalDbVersion } from "../hooks/useLocalDb";
import { getDb } from "../lib/localDb";
import { PHASES, exercisesForPhase } from "../data/curriculum";
import { canUnlockPhase, getNextAvailableExercise } from "../services/curriculumService";
import { StatusBadge } from "../components/StatusBadge";

export function LearnHub() {
  useLocalDbVersion();
  const db = getDb();
  const next = getNextAvailableExercise();

  const [expandedPhaseId, setExpandedPhaseId] = useState<string | null>(() => {
    if (next) return next.exercise.phaseId;
    return "phase-0";
  });

  const phasesWithStatus = PHASES.map((phase) => {
    const exercises = exercisesForPhase(phase.id);
    const masteredCount = exercises.filter((e) => db.progress[e.id]?.status === "MASTERED").length;
    const isUnlocked = canUnlockPhase(phase.id);
    const isComplete = exercises.length > 0 && masteredCount === exercises.length;
    const isCurrent = isUnlocked && !isComplete;

    return {
      ...phase,
      exercises,
      masteredCount,
      totalCount: exercises.length,
      isUnlocked,
      isComplete,
      isCurrent,
      progressPercent: exercises.length === 0 ? 0 : Math.round((masteredCount / exercises.length) * 100),
    };
  });

  const totalMastered = Object.values(db.progress).filter((p) => p.status === "MASTERED").length;
  const currentActivePhase = phasesWithStatus.find((p) => p.isCurrent) ?? phasesWithStatus[0];

  const totalExercises = phasesWithStatus.reduce((n, p) => n + p.totalCount, 0);
  const overallPercent = totalExercises === 0 ? 0 : Math.round((totalMastered / totalExercises) * 100);
  const lastStage = phasesWithStatus[phasesWithStatus.length - 1]?.number ?? 10;

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-8">
      {/* Header */}
      <header className="pt-2">
        <h1 className="text-[1.75rem] font-bold leading-tight text-parchment md:text-4xl">Your journey</h1>
        <p className="mt-1 max-w-xl text-sm text-parchment/60">
          From your first grip to leading praise on a live church stage. Master each stage to unlock the next.
        </p>
        <div className="mt-5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-semibold text-parchment">
              Stage {currentActivePhase.number} of {lastStage}
            </span>
            <span className="text-parchment/50">
              {totalMastered} of {totalExercises} lessons mastered
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-charcoal-800" role="progressbar" aria-valuenow={overallPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Whole curriculum progress">
            <div className="h-full rounded-full bg-gradient-to-r from-gold-400 to-ember-500" style={{ width: `${Math.max(overallPercent, 1.5)}%` }} />
          </div>
        </div>
      </header>

      {/* Continue */}
      {next && (
        <Link
          to={`/curriculum/${next.exercise.id}`}
          className="panel group flex items-center gap-4 p-4 transition hover:bg-charcoal-900 md:p-5"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-400 to-ember-500 text-charcoal-950 shadow-[0_8px_22px_-8px_rgb(224_97_43/0.7)]">
            <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-gold-300">Continue</p>
            <p className="font-display text-lg font-bold leading-snug text-parchment">{next.exercise.name}</p>
            <p className="text-xs text-parchment/50">
              Target {next.exercise.targetBpm} BPM, {next.exercise.durationMinutes} min
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-parchment/30 transition group-hover:translate-x-0.5 group-hover:text-gold-400" />
        </Link>
      )}

      {/* The path: Stage 0 at the top, Stage 10 at the bottom */}
      <section aria-labelledby="path-title">
        <h2 id="path-title" className="text-xl font-bold text-parchment">
          The path
        </h2>

        <ol className="relative mt-5">
          <span
            aria-hidden="true"
            className="absolute bottom-6 left-[19px] top-6 w-0.5 rounded-full bg-gradient-to-b from-gold-500/60 via-charcoal-700 to-charcoal-800"
          />
          {phasesWithStatus.map((phase) => {
            const isOpen = expandedPhaseId === phase.id && phase.isUnlocked;
            const [, ...nameParts] = phase.title.split(" — ");
            const name = nameParts.join(" — ") || phase.title;

            return (
              <li key={phase.id} className="relative flex gap-4 pb-4 last:pb-0">
                {/* Node */}
                <span
                  className={[
                    "relative z-10 mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-base font-bold",
                    phase.isComplete
                      ? "bg-success text-charcoal-950"
                      : phase.isCurrent
                        ? "bg-gradient-to-br from-gold-400 to-ember-500 text-charcoal-950 shadow-[0_0_24px_rgb(232_169_59/0.55)]"
                        : phase.isUnlocked
                          ? "bg-charcoal-800 text-gold-300"
                          : "bg-charcoal-900 text-parchment/35 shadow-[inset_0_0_0_1px_rgb(255_228_196/0.08)]",
                  ].join(" ")}
                  aria-hidden="true"
                >
                  {phase.isComplete ? <CheckCircle2 className="h-5 w-5" /> : phase.number}
                </span>

                <div className={`min-w-0 flex-1 ${phase.isCurrent ? "panel p-4 md:p-5" : "py-1"}`}>
                  <button
                    type="button"
                    onClick={() => phase.isUnlocked && setExpandedPhaseId(isOpen ? null : phase.id)}
                    aria-expanded={phase.isUnlocked ? isOpen : undefined}
                    disabled={!phase.isUnlocked}
                    className="flex w-full items-start justify-between gap-3 text-left disabled:cursor-default"
                  >
                    <div className="min-w-0">
                      <p className={`text-xs font-semibold ${phase.isCurrent ? "text-gold-300" : "text-parchment/40"}`}>
                        Stage {phase.number}
                        {phase.isCurrent && " · you are here"}
                        {phase.isComplete && " · complete"}
                      </p>
                      <h3
                        className={`mt-0.5 font-display text-lg font-bold leading-snug ${
                          phase.isUnlocked ? "text-parchment" : "text-parchment/45"
                        }`}
                      >
                        {name}
                      </h3>
                      <p className={`mt-0.5 text-sm ${phase.isUnlocked ? "text-parchment/55" : "line-clamp-1 text-parchment/30"}`}>
                        {phase.subtitle}
                      </p>
                    </div>
                    <span className="mt-1 flex shrink-0 items-center gap-2 text-xs text-parchment/45">
                      {phase.isUnlocked ? (
                        <>
                          <span>
                            {phase.masteredCount}/{phase.totalCount}
                          </span>
                          <ChevronDown className={`h-4 w-4 transition ${isOpen ? "rotate-180 text-gold-400" : ""}`} />
                        </>
                      ) : (
                        <Lock className="h-3.5 w-3.5" aria-label="Locked" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <ul className="mt-4 space-y-1.5">
                      {phase.exercises.map((exercise) => {
                        const status = db.progress[exercise.id]?.status ?? "LOCKED";
                        const isAccessible = status !== "LOCKED";
                        const row = (
                          <>
                            <div className="min-w-0">
                              <p className={`text-sm font-semibold ${isAccessible ? "text-parchment" : "text-parchment/40"}`}>
                                {exercise.name}
                              </p>
                              <p className="text-xs text-parchment/40">
                                Target {exercise.targetBpm} BPM, {exercise.durationMinutes} min
                              </p>
                            </div>
                            <StatusBadge status={status} />
                          </>
                        );
                        return (
                          <li key={exercise.id}>
                            {isAccessible ? (
                              <Link
                                to={`/curriculum/${exercise.id}`}
                                className="flex items-center justify-between gap-3 rounded-2xl bg-charcoal-800/60 px-3.5 py-3 transition hover:bg-charcoal-800"
                              >
                                {row}
                              </Link>
                            ) : (
                              <div className="flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3">{row}</div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* SPECIALIZED SCHOOLS & LIBRARIES (EXPLORATION SPACE) */}
      <section className="space-y-4 pt-2">
        <div>
          <h2 className="text-xl font-bold text-parchment">Go deeper</h2>
          <p className="text-sm text-parchment/55">Reference schools you can dip into any time, alongside the path.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {/* 40 PAS Rudiments */}
          <Link
            to="/rudiments"
            className="panel flex flex-col justify-between p-5 transition hover:bg-charcoal-900"
          >
            <div>
              <div className="rounded-xl bg-gold-500/10 p-2.5 text-gold-400 w-fit">
                <Drum className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-parchment">40 PAS Rudiments School</h3>
              <p className="mt-1 text-xs text-parchment/60">
                The authoritative international rudiments with Open-Close-Open tempo development.
              </p>
            </div>
            <div className="mt-4 text-xs font-bold text-gold-400 flex items-center gap-1">
              Explore Rudiments <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          {/* Double Bass School */}
          <Link
            to="/double-bass"
            className="panel flex flex-col justify-between p-5 transition hover:bg-charcoal-900"
          >
            <div>
              <div className="rounded-xl bg-gold-500/10 p-2.5 text-gold-400 w-fit">
                <Footprints className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-parchment">Double Bass Pedal School</h3>
              <p className="mt-1 text-xs text-parchment/60">
                Foot mechanics, slide doubles, endurance pyramids, and high-velocity gospel chops.
              </p>
            </div>
            <div className="mt-4 text-xs font-bold text-gold-400 flex items-center gap-1">
              Pedal Drills <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          {/* Shed Tracks */}
          <Link
            to="/shed-tracks"
            className="panel flex flex-col justify-between p-5 transition hover:bg-charcoal-900"
          >
            <div>
              <div className="rounded-xl bg-gold-500/10 p-2.5 text-gold-400 w-fit">
                <Flame className="h-5 w-5 text-amber-400" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-parchment">Shed Loops & Play-Alongs</h3>
              <p className="mt-1 text-xs text-parchment/60">
                Praise grooves, slow worship backing tracks, and tempo development tools.
              </p>
            </div>
            <div className="mt-4 text-xs font-bold text-gold-400 flex items-center gap-1">
              Play Along <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          {/* Drummer's Library */}
          <Link
            to="/library"
            className="panel flex flex-col justify-between p-5 transition hover:bg-charcoal-900"
          >
            <div>
              <div className="rounded-xl bg-gold-500/10 p-2.5 text-gold-400 w-fit">
                <BookOpen className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-parchment">Drummer's Library</h3>
              <p className="mt-1 text-xs text-parchment/60">
                Short reads on musicality, serving the church, Ghanaian heritage and technique.
              </p>
            </div>
            <div className="mt-4 text-xs font-bold text-gold-400 flex items-center gap-1">
              Read Articles <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
