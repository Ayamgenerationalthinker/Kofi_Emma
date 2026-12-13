import { PHOTOS } from "../data/photos";
import { themeColor } from "../lib/themeColor";
import { useState } from "react";
import { Link } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Flame, Gauge, Clock, CheckCircle2, ArrowRight, Trophy } from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { useLocalDbVersion } from "../hooks/useLocalDb";
import { getProgressSummary, getBpmHistory, getAccuracyHistory, getRecentSessions } from "../services/progressService";
import { buildSkillTrends, lessonForSkill, skillToWorkOn, SKILL_EXPLANATION, type SkillTrend } from "../services/skillTrendService";
import { loadTimingStore } from "../lib/timingStore";
import { getUnlockedAchievements } from "../services/achievementService";
import { ACHIEVEMENTS } from "../data/achievements";
import { EmptyState } from "../components/StatusStates";
import { getDb } from "../lib/localDb";

const RANGES = [
  { key: "7", label: "7 days" },
  { key: "30", label: "30 days" },
  { key: "90", label: "90 days" },
  { key: "all", label: "All time" },
];

function parseRangeDays(value: string): number | "all" {
  if (value === "all") return "all";
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 30;
}

export function Progress() {
  const { user } = useAppContext();
  const [range, setRange] = useState("30");

  useLocalDbVersion();
  const db = getDb();
  const summary = getProgressSummary(user!.timezone);

  const rangeDays = parseRangeDays(range);
  const bpmData = getBpmHistory({ days: rangeDays }).map((p) => ({ ...p, dateLabel: formatDate(p.date) }));
  const accuracyData = getAccuracyHistory({ days: rangeDays }).map((p) => ({ ...p, dateLabel: formatDate(p.date) }));

  const skillTrends = buildSkillTrends(db.attempts || [], loadTimingStore().sessions);
  const focusSkill = skillToWorkOn(skillTrends);
  const focusLesson = focusSkill
    ? lessonForSkill(
        focusSkill.skill,
        (id) => !!db.progress[id] && db.progress[id].status !== "LOCKED",
        (id) => db.progress[id]?.status === "MASTERED"
      )
    : null;
  const unlockedAchievements = getUnlockedAchievements();
  const recentSessions = getRecentSessions(10);

  // Group practice history by Today, Yesterday, Earlier
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];
  const yesterdayDate = new Date(today);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = yesterdayDate.toISOString().split("T")[0];

  const attempts = db.attempts || [];
  const fastestCleanAttempt = attempts
    .filter((a) => a.accuracy >= 90)
    .sort((a, b) => b.cleanBpm - a.cleanBpm)[0];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pt-2">
        <h1 className="text-[1.75rem] font-bold leading-tight md:text-4xl">Your progress</h1>
        <p className="mt-1 text-sm text-parchment/60">Every clean rep adds up. Here's what your practice has built so far.</p>
      </div>

      {/* Top 4 Core Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard
          icon={<Clock className="h-5 w-5" />}
          label="Total Practice"
          value={`${Math.floor(summary.totalMinutesPracticed / 60)}h ${summary.totalMinutesPracticed % 60}m`}
        />
        <SummaryCard
          icon={<Flame className="h-5 w-5 text-warning" />}
          label="Current Streak"
          value={`${summary.streak.currentStreak} Days`}
        />
        <SummaryCard
          icon={<Gauge className="h-5 w-5 text-gold-400" />}
          label="Fastest Clean BPM"
          value={summary.bestBpm ? `${summary.bestBpm} BPM` : "—"}
        />
        <SummaryCard
          icon={<CheckCircle2 className="h-5 w-5 text-success" />}
          label="Lessons mastered"
          value={`${summary.masteredExercises} / ${summary.totalExercises}`}
        />
      </div>

      {/* SMART RECOMMENDATION ENGINE (DETERMINISTIC COACH) */}
      {summary.hasAnyData && (
      <section className="panel p-6 shadow-[inset_0_0_0_1px_rgb(var(--c-gold-500)/0.25)]">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <span className="text-sm font-semibold text-gold-300">Coach says</span>
            {summary.averageAccuracy >= 94 ? (
              <div>
                <h3 className="text-base font-bold text-parchment">You are locked in. Ready to increase tempo!</h3>
                <p className="mt-1 text-xs text-parchment/70">
                  Your accuracy average is {summary.averageAccuracy}%. Raise your tempo by 4–5 BPM, then confirm it with a Timing Coach take before you move on.
                </p>
                <Link
                  to="/timing-coach"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gold-500 px-4 py-2 text-xs font-bold text-charcoal-950 hover:bg-gold-400"
                >
                  Check my timing <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : focusSkill ? (
              <div>
                <h3 className="text-base font-bold text-parchment">Work on your {focusSkill.skill.toLowerCase()} next.</h3>
                <p className="mt-1 text-xs text-parchment/70">
                  {focusSkill.latest === null
                    ? `You have no ${focusSkill.skill.toLowerCase()} results yet. ${SKILL_EXPLANATION[focusSkill.skill]}`
                    : `It's your lowest skill right now (${focusSkill.latest}). Slow down 10 BPM and make it clean before you speed up again.`}
                </p>
                <Link
                  to={focusSkill.skill === "Timing" ? "/timing-coach" : focusLesson ? `/curriculum/${focusLesson.id}` : "/practice"}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gold-500 px-4 py-2 text-xs font-bold text-charcoal-950 hover:bg-gold-400"
                >
                  {focusSkill.skill === "Timing" ? "Do a Timing Coach take" : focusLesson ? `Practise: ${focusLesson.name}` : "Start practice"}{" "}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div>
                <h3 className="text-base font-bold text-parchment">Build the daily practice habit.</h3>
                <p className="mt-1 text-xs text-parchment/70">
                  15 minutes of disciplined metronome work every day is superior to 2 hours once a week.
                </p>
                <Link
                  to="/practice"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gold-500 px-4 py-2 text-xs font-bold text-charcoal-950 hover:bg-gold-400"
                >
                  Start Practice <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      )}

      {/* Empty State Banner if no sessions yet */}
      {summary.totalMinutesPracticed === 0 && summary.masteredExercises === 0 && attempts.length === 0 && (
        <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#111] p-6 text-white md:p-8">
          <img
            src={PHOTOS.stageKit.src}
            alt=""
            className="absolute inset-0 -z-10 h-full w-full object-cover"
            style={{ objectPosition: PHOTOS.stageKit.focus }}
            decoding="async"
          />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/70 to-black/20" />
          <div className="relative max-w-md">
            <h2 className="text-2xl font-bold leading-tight text-white">Your story starts with one session</h2>
            <p className="mt-2 text-sm text-white/75">
              Complete your first practice session to build your skill history, personal records, and unlocked achievements.
            </p>
            <Link
              to="/practice"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-display font-bold text-[#111]"
            >
              Start First Practice <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}

      {/* SKILLS OVER TIME */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-parchment">Your skills, week by week</h2>
          <p className="mt-1 text-xs text-parchment/55">
            The last 8 weeks, from your Timing Coach takes and the attempts you log. Weeks without practice for a skill
            are left blank.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {skillTrends.map((t) => (
            <SkillTrendCard key={t.skill} trend={t} />
          ))}
        </div>
      </section>

      {/* PERSONAL RECORDS & MILESTONES */}
      <section className="panel p-6">
        <div className="flex items-center gap-2 font-display text-lg font-bold text-gold-300">
          <Trophy className="h-4 w-4" />
          Personal Records & Milestones
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="panel-raised p-4">
            <span className="text-xs text-parchment/50">Longest Streak</span>
            <p className="mt-1 font-display text-2xl font-bold text-warning">{summary.streak.longestStreak} Days</p>
          </div>
          <div className="panel-raised p-4">
            <span className="text-xs text-parchment/50">Fastest Clean Groove</span>
            <p className="mt-1 font-display text-2xl font-bold text-gold-400">
              {fastestCleanAttempt ? `${fastestCleanAttempt.cleanBpm} BPM` : "—"}
            </p>
          </div>
          <div className="panel-raised p-4">
            <span className="text-xs text-parchment/50">Achievements unlocked</span>
            <p className="mt-1 font-display text-2xl font-bold text-parchment">
              {unlockedAchievements.length} / {ACHIEVEMENTS.length}
            </p>
          </div>
        </div>
      </section>

      {/* PRACTICE HISTORY FEED */}
      {recentSessions.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-parchment">Practice history</h2>
            <span className="text-xs text-parchment/40">{recentSessions.length} Recent Logs</span>
          </div>

          <div className="divide-y divide-charcoal-800 panel">
            {recentSessions.map((s, i) => {
              const isToday = s.date.startsWith(todayStr);
              const isYesterday = s.date.startsWith(yesterday);
              const dateTag = isToday ? "Today" : isYesterday ? "Yesterday" : formatDate(s.date);

              return (
                <div key={i} className="flex flex-col justify-between gap-1 p-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-charcoal-800 px-2 py-0.5 text-[10px] font-bold uppercase text-gold-400">
                        {dateTag}
                      </span>
                      <span className="text-xs text-parchment/60">{s.date}</span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-parchment">
                      Shed Practice Session &middot; {s.totalMinutes} min
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-parchment/50">
                    <span>Duration: <strong className="text-parchment">{s.totalMinutes} min</strong></span>
                    <span className="text-success font-semibold">Completed</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* CHARTS WITH RANGE SELECTOR */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-parchment">Trends</h2>
          <div className="flex flex-wrap gap-1.5">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  range === r.key
                    ? "bg-gold-500 text-charcoal-950 font-bold"
                    : "border border-charcoal-700 bg-charcoal-800 text-parchment/60 hover:text-parchment"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* BPM Chart */}
          <div className="panel p-5">
            <h3 className="mb-3 text-sm font-bold text-parchment">Clean BPM Progression</h3>
            {bpmData.length === 0 ? (
              <EmptyState message="Complete an exercise session to track your clean BPM trend." />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={bpmData} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeColor("line", 0.08)} />
                  <XAxis dataKey="dateLabel" stroke={themeColor("parchment", 0.4)} tick={{ fontSize: 11, fill: themeColor("parchment", 0.65) }} />
                  <YAxis stroke={themeColor("parchment", 0.4)} tick={{ fontSize: 11, fill: themeColor("parchment", 0.65) }} width={36} />
                  <Tooltip contentStyle={{ background: themeColor("charcoal-900"), border: `1px solid ${themeColor("charcoal-600")}`, color: themeColor("parchment") }} />
                  <Line type="monotone" dataKey="cleanBpm" name="Clean BPM" stroke={themeColor("gold-500")} strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Accuracy Chart */}
          <div className="panel p-5">
            <h3 className="mb-3 text-sm font-bold text-parchment">Accuracy Over Time</h3>
            {accuracyData.length === 0 ? (
              <EmptyState message="Complete an exercise session to track your accuracy trend." />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={accuracyData} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeColor("line", 0.08)} />
                  <XAxis dataKey="dateLabel" stroke={themeColor("parchment", 0.4)} tick={{ fontSize: 11, fill: themeColor("parchment", 0.65) }} />
                  <YAxis domain={[0, 100]} stroke={themeColor("parchment", 0.4)} tick={{ fontSize: 11, fill: themeColor("parchment", 0.65) }} width={36} />
                  <Tooltip contentStyle={{ background: themeColor("charcoal-900"), border: `1px solid ${themeColor("charcoal-600")}`, color: themeColor("parchment") }} />
                  <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke={themeColor("success")} strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="panel flex flex-col gap-2 p-4">
      {icon && <div className="text-gold-400">{icon}</div>}
      <p className="font-display text-[1.7rem] font-bold leading-none text-parchment">{value}</p>
      <p className="text-xs text-parchment/50">{label}</p>
    </div>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function SkillTrendCard({ trend }: { trend: SkillTrend }) {
  const hasData = trend.latest !== null;
  const changeText =
    trend.change === null ? null : trend.change === 0 ? "no change" : `${trend.change > 0 ? "+" : ""}${trend.change} since ${trend.weeks.find((w) => w.value !== null)?.label}`;
  return (
    <div className="panel p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-bold text-parchment">{trend.skill}</h3>
        <span className="font-display text-2xl font-bold text-parchment">{hasData ? trend.latest : "—"}</span>
      </div>
      <p className="mt-0.5 text-xs text-parchment/55">{SKILL_EXPLANATION[trend.skill]}</p>
      {hasData ? (
        <>
          <div className="mt-3 h-24" aria-label={`${trend.skill} over the last 8 weeks`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend.weeks} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={themeColor("line", 0.08)} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: themeColor("parchment", 0.55) }} interval={1} stroke={themeColor("parchment", 0.25)} />
                <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fontSize: 10, fill: themeColor("parchment", 0.55) }} stroke={themeColor("parchment", 0.25)} />
                <Tooltip
                  formatter={(v: number, _n, item) => [`${v} (${item.payload.samples} ${trend.skill === "Timing" ? "takes" : "attempts"})`, trend.skill]}
                  contentStyle={{ fontSize: 12 }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={themeColor("gold-500")}
                  strokeWidth={2}
                  dot={{ r: 3, fill: themeColor("gold-500") }}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 text-xs text-parchment/60">
            {[changeText, trend.detail, `${trend.totalSamples} ${trend.skill === "Timing" ? "takes" : "attempts"}`]
              .filter(Boolean)
              .join(", ")}
          </p>
        </>
      ) : (
        <p className="mt-3 text-xs text-parchment/50">
          {trend.skill === "Timing" ? (
            <>
              No takes yet. <Link to="/timing-coach" className="font-semibold text-gold-300">Do a Timing Coach take</Link> to start
              tracking it.
            </>
          ) : (
            "No results yet. Log an attempt after practising a lesson that trains this skill."
          )}
        </p>
      )}
    </div>
  );
}
