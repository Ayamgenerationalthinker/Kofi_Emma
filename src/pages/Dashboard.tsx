import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Play, Flame, ChevronRight } from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { useLocalDbVersion } from "../hooks/useLocalDb";
import { getCurriculumState, getNextAvailableExercise } from "../services/curriculumService";
import { getProgressSummary } from "../services/progressService";
import { generateTodayLesson, readTodayLesson } from "../services/practicePlannerService";
import { shouldShowAccountPrompt, dismissAccountPrompt } from "../services/settingsService";
import { getExercise } from "../data/curriculum";
import { loadTimingStore } from "../lib/timingStore";
import { PHOTOS } from "../data/photos";
import { AccountSheet } from "../components/account/AccountSheet";

function getGreeting(name?: string): string {
  const hour = new Date().getHours();
  let timeGreeting = "Good evening";
  if (hour < 12) timeGreeting = "Good morning";
  else if (hour < 17) timeGreeting = "Good afternoon";

  return name ? `${timeGreeting}, ${name}` : `${timeGreeting}, Drummer`;
}

/** Splits "Stage 0 — Orientation & Kit Fundamentals" into its number label and name. */
function splitStageTitle(title?: string): { label: string; name: string } {
  if (!title) return { label: "", name: "" };
  const [label, ...rest] = title.split(" — ");
  return { label, name: rest.join(" — ") || title };
}

export function Dashboard() {
  const { user } = useAppContext();
  const { cloudAvailable, user: cloudUser } = useAuth();
  const timezone = user?.timezone || "UTC";

  useEffect(() => {
    generateTodayLesson(timezone);
  }, [timezone]);

  useLocalDbVersion();
  const state = getCurriculumState();
  const progress = getProgressSummary(timezone);
  const lesson = readTodayLesson(timezone);
  const next = getNextAvailableExercise();
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const lastTake = useMemo(() => loadTimingStore().sessions[0] ?? null, []);

  const currentPhase = state.phases.find((p) => p.number === state.currentPhaseNumber) ?? state.phases[0];
  const stage = splitStageTitle(currentPhase?.title);
  const totalStages = state.phases.length - 1;

  const showAccountPrompt =
    cloudAvailable &&
    !cloudUser &&
    shouldShowAccountPrompt() &&
    (progress.masteredExercises >= 1 || progress.streak.currentStreak >= 3);

  const activeExercise = next ? next.exercise : (lesson?.lessonParts[0] ? getExercise(lesson.lessonParts[0].exerciseId) : undefined);
  const streak = progress.streak.currentStreak;
  const mastered = progress.masteredExercises;

  const routine = [
    { title: "Warm up", detail: "Relaxed rebound & fulcrum", meta: "5 min · 60 BPM", current: false },
    {
      title: "Core lesson",
      detail: activeExercise?.name ?? "Hand technique",
      meta: `10 min · target ${activeExercise?.targetBpm ?? 80} BPM`,
      current: true,
    },
    { title: "Musical application", detail: "Take it to the kit as a groove", meta: "10 min · full kit", current: false },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      {/* Greeting */}
      <header className="flex items-start justify-between gap-4 pt-2">
        <div>
          <h1 className="text-[1.75rem] font-bold leading-tight text-parchment md:text-4xl">{getGreeting(user?.name)}</h1>
          <p className="mt-1 text-sm text-parchment/55">
            {mastered > 0
              ? `${mastered} ${mastered === 1 ? "lesson" : "lessons"} mastered. Keep the groove going.`
              : "Here's exactly what to play next."}
          </p>
        </div>
        <div
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ${
            streak > 0 ? "bg-ember-500/15 text-ember-400" : "bg-charcoal-800/80 text-parchment/50"
          }`}
          title={`${streak}-day practice streak`}
        >
          <Flame className="h-4 w-4" aria-hidden="true" />
          <span>{streak}</span>
          <span className="sr-only">day streak</span>
        </div>
      </header>

      {/* The one thing to do now, set on a real drum photo */}
      <section
        className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#111] text-white"
        aria-labelledby="next-lesson-title"
      >
        <img
          src={PHOTOS.sticksOnSnare.src}
          alt={PHOTOS.sticksOnSnare.alt}
          className="absolute inset-0 -z-10 h-full w-full object-cover md:left-auto md:w-[58%]"
          style={{ objectPosition: PHOTOS.sticksOnSnare.focus }}
          decoding="async"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/70 to-black/5 md:bg-gradient-to-r md:from-[#111] md:from-40% md:via-[#111]/80 md:via-55% md:to-transparent"
        />
        <div className="flex min-h-[420px] flex-col justify-end gap-6 p-6 md:min-h-[340px] md:max-w-[58%] md:justify-center md:p-10">
          <div>
            <p className="text-sm font-medium text-white/70">
              Up next · {stage.label} of {totalStages}
            </p>
            <h2 id="next-lesson-title" className="mt-2 text-[2rem] font-bold leading-[1.05] md:text-[2.75rem]">
              {activeExercise?.name ?? "Double Stroke Roll — Open/Close/Open"}
            </h2>
            <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-white/75 md:text-base">
              {activeExercise?.description ?? "Develop clean diddle rebound and smooth tempo modulation."}
            </p>
            <p className="mt-4 text-sm text-white/70">
              Target {activeExercise?.targetBpm ?? 80} BPM · {activeExercise?.durationMinutes ?? 5} min
            </p>
          </div>

          <Link
            to={activeExercise?.id ? `/curriculum/${activeExercise.id}` : "/learn"}
            className="group inline-flex items-center gap-3 self-start rounded-full bg-white py-2 pl-2 pr-6 font-display text-lg font-bold text-[#111] transition active:scale-[0.98]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#111] text-white transition group-hover:scale-105">
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            </span>
            Start Lesson
          </Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Today's routine */}
        <section className="panel p-5 md:p-6" aria-labelledby="routine-title">
          <div className="flex items-baseline justify-between">
            <h2 id="routine-title" className="text-xl font-bold text-parchment">
              Today's routine
            </h2>
            <span className="text-sm text-parchment/50">25 min</span>
          </div>
          <ol className="relative mt-5 space-y-5">
            <span className="absolute bottom-3 left-[11px] top-3 w-px bg-gradient-to-b from-gold-500/50 via-gold-500/20 to-transparent" aria-hidden="true" />
            {routine.map((step, i) => (
              <li key={step.title} className="relative flex gap-4">
                <span
                  className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    step.current
                      ? "bg-gradient-to-br from-gold-400 to-ember-500 text-charcoal-950 shadow-[0_0_16px_rgb(var(--c-gold-500)/0.5)]"
                      : "bg-charcoal-800 text-parchment/60"
                  }`}
                >
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${step.current ? "text-gold-300" : "text-parchment/60"}`}>{step.title}</p>
                  <p className="truncate text-base font-semibold text-parchment">{step.detail}</p>
                  <p className="text-xs text-parchment/45">{step.meta}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link to="/practice" className="btn-quiet mt-6 w-full">
            Start the full guided session
          </Link>
        </section>

        <div className="space-y-6">
          {/* Stage progress */}
          <Link to="/learn" className="panel group flex items-center gap-5 p-5 transition hover:bg-charcoal-900">
            <StageRing value={currentPhase?.progress ?? 0} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-parchment/50">
                {stage.label} of {totalStages}
              </p>
              <p className="font-display text-lg font-bold leading-snug text-parchment">{stage.name}</p>
              <p className="mt-0.5 text-xs text-gold-400">See your whole journey</p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-parchment/30 transition group-hover:translate-x-0.5 group-hover:text-gold-400" />
          </Link>

          {/* Timing check */}
          <Link to="/timing-coach" className="panel group flex items-center gap-5 p-5 transition hover:bg-charcoal-900">
            <div className="relative isolate flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-2xl">
              <img
                src={PHOTOS.stageLights.srcSmall}
                alt=""
                className="absolute inset-0 -z-10 h-full w-full object-cover"
                style={{ objectPosition: PHOTOS.stageLights.focus }}
                loading="lazy"
                decoding="async"
              />
              {lastTake && (
                <span className="flex h-full w-full items-center justify-center bg-black/55 font-display text-xl font-bold text-white">
                  {lastTake.accuracyPercent}%
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold leading-snug text-parchment">
                {lastTake ? "Last timing check" : "How's your timing?"}
              </p>
              <p className="text-sm text-parchment/55">
                {lastTake
                  ? `${lastTake.bpm} BPM. Play another take and beat it.`
                  : "Play to the click and the app listens for rushing and dragging."}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-parchment/30 transition group-hover:translate-x-0.5 group-hover:text-gold-400" />
          </Link>
        </div>
      </div>

      {/* Account backup prompt, when eligible */}
      {showAccountPrompt && (
        <div className="panel flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-parchment/75">
            <strong className="text-parchment">Keep your progress safe.</strong> Create a free account to back up your streak and
            lessons across devices.
          </p>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setAccountSheetOpen(true)} className="btn-stage px-5 py-2 text-sm">
              Create account
            </button>
            <button type="button" onClick={dismissAccountPrompt} className="text-sm text-parchment/45 hover:text-parchment">
              Later
            </button>
          </div>
        </div>
      )}

      <AccountSheet open={accountSheetOpen} onClose={() => setAccountSheetOpen(false)} />
    </div>
  );
}

function StageRing({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[72px] w-[72px] shrink-0" role="img" aria-label={`Stage ${clamped}% complete`}>
      <svg viewBox="0 0 72 72" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="stage-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: "rgb(var(--c-gold-400))" }} />
            <stop offset="100%" style={{ stopColor: "rgb(var(--c-ember-500))" }} />
          </linearGradient>
        </defs>
        <circle cx="36" cy="36" r={r} fill="none" style={{ stroke: "rgb(var(--c-line) / 0.1)" }} strokeWidth="6" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke="url(#stage-ring)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-lg font-bold text-parchment">
        {clamped}%
      </span>
    </div>
  );
}
