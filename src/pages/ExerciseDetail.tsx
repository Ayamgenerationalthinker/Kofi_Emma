import { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  Lock,
  ArrowLeft,
  CheckCircle2,
  ArrowRight,
  BookOpen,
} from "lucide-react";
import { useLocalDbVersion } from "../hooks/useLocalDb";
import { getDb } from "../lib/localDb";
import { getExercise, getPhase, type CurriculumExercise } from "../data/curriculum";
import { canAccessExercise, getNextAvailableExercise } from "../services/curriculumService";
import { recordAttempt } from "../services/performanceAnalysisService";
import { StatusBadge } from "../components/StatusBadge";
import { EmptyState } from "../components/StatusStates";
import { DrumScore } from "../components/DrumScore";

export function ExerciseDetail() {
  const { exerciseId } = useParams<{ exerciseId: string }>();
  useLocalDbVersion();

  const exercise = exerciseId ? getExercise(exerciseId) : undefined;
  if (!exercise) {
    return <EmptyState message="This lesson doesn't exist." />;
  }

  return <ExerciseDetailView exercise={exercise} />;
}

function ExerciseDetailView({ exercise }: { exercise: CurriculumExercise }) {
  const navigate = useNavigate();
  const db = getDb();
  const progress = db.progress[exercise.id];
  const accessible = canAccessExercise(exercise.id);
  const phase = getPhase(exercise.phaseId);

  // Metronome & Audio preview
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBpm, setCurrentBpm] = useState(exercise.targetBpm);
  const [practiceSeconds, setPracticeSeconds] = useState(0);
  const [completing, setCompleting] = useState(false);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = window.setInterval(() => {
        setPracticeSeconds((s) => s + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying]);

  if (!accessible) {
    const prerequisites = exercise.prerequisiteIds
      .map((id) => getExercise(id))
      .filter((e): e is NonNullable<typeof e> => !e);
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="flex flex-col items-center gap-3 panel p-10 text-center shadow-xl">
          <div className="rounded-full bg-charcoal-800 p-4 text-parchment/40">
            <Lock className="h-10 w-10" />
          </div>
          <h1 className="text-xl font-bold text-parchment">{exercise.name}</h1>
          <p className="text-sm text-parchment/60 max-w-md">
            This lesson is locked.
            {prerequisites.length > 0 ? (
              <> Complete <strong>{prerequisites.map((p) => p.name).join(", ")}</strong> first.</>
            ) : (
              " Complete earlier stages in your journey to unlock."
            )}
          </p>
          <Link
            to="/learn"
            className="mt-4 rounded-xl bg-gold-500 px-5 py-2.5 text-xs font-bold text-charcoal-950 hover:bg-gold-400"
          >
            View Journey Roadmap
          </Link>
        </div>
      </div>
    );
  }

  const handleBpmChange = (newBpm: number) => {
    setCurrentBpm(Math.max(exercise.minimumBpm, Math.min(exercise.maximumBpm, newBpm)));
  };

  const handleCompleteLesson = () => {
    setCompleting(true);
    try {
      const clientAttemptId = `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      recordAttempt({
        exerciseId: exercise.id,
        cleanBpm: currentBpm,
        accuracy: 98,
        durationMinutes: 5,
        clientAttemptId,
      });

      const next = getNextAvailableExercise();
      if (next && next.exercise.id !== exercise.id) {
        navigate(`/curriculum/${next.exercise.id}`);
      } else {
        navigate("/learn");
      }
    } finally {
      setCompleting(false);
    }
  };

  const isMastered = progress?.status === "MASTERED";

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16 animate-in fade-in">
      <BackLink />

      {/* Lesson Header */}
      <header className="panel p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-parchment/55">
              {phase?.title.replace(" — ", ": ")} · {exercise.styleLabel}
            </span>
          </div>
          <StatusBadge status={progress?.status ?? "AVAILABLE"} />
        </div>

        <h1 className="mt-3 text-[1.75rem] font-bold leading-tight text-parchment md:text-4xl">{exercise.name}</h1>
        <p className="mt-2 text-sm text-parchment/80 leading-relaxed">{exercise.description}</p>

        {/* Source Attribution Tag */}
        {exercise.source && (
          <div className="mt-4 inline-flex items-center gap-2 panel-raised px-3 py-1.5 text-xs text-parchment/60">
            <BookOpen className="h-3.5 w-3.5 text-gold-400" />
            <span>
              Source: <strong className="text-parchment/90">{exercise.source.name}</strong>
              {exercise.source.chapter ? ` — ${exercise.source.chapter}` : ""}
              {exercise.source.page ? ` (p. ${exercise.source.page})` : ""}
            </span>
          </div>
        )}
      </header>

      {/* 1. UNDERSTAND & WHY */}
      <section className="panel p-6 shadow-md">
<h2 className="font-display text-lg font-bold text-parchment">Why you are learning this</h2>
        <p className="mt-2 text-sm text-parchment/80 leading-relaxed">{exercise.purpose}</p>

        <div className="mt-4 flex flex-wrap gap-2">
          {exercise.skills?.map((skill) => (
            <span
              key={skill}
              className="rounded-lg border border-charcoal-700 bg-charcoal-800/80 px-2.5 py-1 text-xs font-medium text-parchment/70"
            >
              {skill}
            </span>
          ))}
        </div>
      </section>

      {/* 2. HEAR IT AND PLAY IT */}
      <section className="panel p-6 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-parchment">Hear it, then play it</h2>
          <span className="text-xs text-parchment/60">
            {exercise.timeSignature} &middot;{" "}
            {exercise.timeSignature === "6/8" && exercise.subdivision === "triplet" ? "8th" : exercise.subdivision} notes
            {isPlaying && (
              <> &middot; practising {Math.floor(practiceSeconds / 60)}:{(practiceSeconds % 60).toString().padStart(2, "0")}</>
            )}
          </span>
        </div>
        <div className="mt-4">
          <DrumScore
            exercise={exercise}
            bpm={currentBpm}
            minBpm={exercise.minimumBpm}
            maxBpm={exercise.maximumBpm}
            onBpmChange={handleBpmChange}
            onPlayingChange={setIsPlaying}
          />
        </div>
        <p className="mt-3 text-xs text-parchment/45">
          Start at {exercise.minimumBpm} BPM. Target: {exercise.targetBpm} BPM, clean, before moving on.
        </p>
      </section>

      {/* 4. TECHNIQUE & COMMON MISTAKES */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="panel p-5">
<h2 className="font-display text-lg font-bold text-parchment">Technique</h2>
          <p className="mt-2 text-xs text-parchment/80 leading-relaxed">{exercise.techniqueNotes}</p>
        </div>

        <div className="panel p-5">
          <h2 className="font-display text-lg font-bold text-parchment">Common mistakes</h2>
          <ul className="mt-2 space-y-1.5 text-xs text-parchment/70 list-disc list-inside leading-relaxed">
            {exercise.commonMistakes.map((mistake, idx) => (
              <li key={idx}>{mistake}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. MUSICAL APPLICATION */}
      {exercise.applications && exercise.applications.length > 0 && (
        <section className="rounded-2xl border border-gold-500/30 bg-charcoal-900/60 p-6">
<h2 className="font-display text-lg font-bold text-parchment">On the kit</h2>
          <p className="mt-1 text-xs text-parchment/70">
            Take this pattern from the practice pad to the drum set:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {exercise.applications.map((appId) => {
              const appExercise = getExercise(appId);
              if (!appExercise) return null;
              return (
                <Link
                  key={appId}
                  to={`/curriculum/${appId}`}
                  className="flex items-center gap-2 panel-raised px-3 py-2 text-xs font-semibold text-gold-300 hover:border-gold-500/50 hover:bg-charcoal-800"
                >
                  <span>{appExercise.name}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. MASTERY CRITERIA & UNLOCK NEXT */}
      <section className="rounded-3xl border border-gold-500/40 bg-gradient-to-br from-charcoal-900 to-charcoal-950 p-6 md:p-8 shadow-xl">
<h2 className="font-display text-lg font-bold text-parchment">When it's mastered</h2>

        <div className="mt-4 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-parchment">
              {isMastered ? "Lesson Mastered!" : "Mastery Requirements"}
            </h3>
            <p className="mt-1 text-xs text-parchment/70">
              {isMastered
                ? `You have mastered this exercise at ${progress?.cleanBpm ?? exercise.targetBpm} BPM.`
                : `Play cleanly at target tempo (${exercise.targetBpm} BPM) with consistent dynamic control.`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCompleteLesson}
            disabled={completing}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gold-500 px-6 py-3 text-sm font-black text-charcoal-950 hover:bg-gold-400 shadow-md active:scale-95 disabled:opacity-50"
          >
            {isMastered ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-charcoal-950" /> Continue to Next Lesson
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 text-charcoal-950" /> Complete & Unlock Next
              </>
            )}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/learn"
      className="inline-flex items-center gap-1.5 text-xs font-bold text-parchment/60 hover:text-gold-400 transition-colors"
    >
      <ArrowLeft className="h-4 w-4" /> Learn
    </Link>
  );
}
