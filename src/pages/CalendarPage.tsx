import { useState, useEffect } from "react";
import { Download, CalendarDays, ExternalLink, Clock, Bell, CheckCircle2 } from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { useLocalDbVersion } from "../hooks/useLocalDb";
import { getReminderSettings } from "../services/settingsService";
import { generateTodayLesson, readTodayLesson } from "../services/practicePlannerService";
import {
  buildTodayIcs,
  buildCustomScheduleIcs,
  buildGoogleCalendarUrl,
  downloadTextFile,
  type PracticeScheduleOptions,
} from "../services/calendarService";
import { todayKey } from "../lib/dates";

type DayCode = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

const DAYS_MAP: { code: DayCode; label: string; full: string }[] = [
  { code: "MO", label: "Mon", full: "Monday" },
  { code: "TU", label: "Tue", full: "Tuesday" },
  { code: "WE", label: "Wed", full: "Wednesday" },
  { code: "TH", label: "Thu", full: "Thursday" },
  { code: "FR", label: "Fri", full: "Friday" },
  { code: "SA", label: "Sat", full: "Saturday" },
  { code: "SU", label: "Sun", full: "Sunday" },
];

export function CalendarPage() {
  const { user } = useAppContext();
  const timezone = user?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  useEffect(() => {
    generateTodayLesson(timezone);
  }, [timezone]);

  useLocalDbVersion();
  const reminders = getReminderSettings();
  const lesson = readTodayLesson(timezone);

  // Custom schedule state
  const [selectedDays, setSelectedDays] = useState<DayCode[]>(["MO", "TU", "WE", "TH", "FR", "SA"]);
  const [practiceTime, setPracticeTime] = useState<string>(reminders.morningTime || "07:00");
  const [durationMinutes, setDurationMinutes] = useState<number>(45);
  const [reminderMinutes, setReminderMinutes] = useState<number>(10);
  const [focusArea, setFocusArea] = useState<string>("40 PAS Rudiments & Gospel Pocket");
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  function toggleDay(code: DayCode) {
    setSelectedDays((prev) =>
      prev.includes(code) ? prev.filter((d) => d !== code) : [...prev, code]
    );
  }

  function handleSelectAllDays() {
    setSelectedDays(["MO", "TU", "WE", "TH", "FR", "SA", "SU"]);
  }

  function handleWeekdaysOnly() {
    setSelectedDays(["MO", "TU", "WE", "TH", "FR"]);
  }

  const scheduleOptions: PracticeScheduleOptions = {
    timeZone: timezone,
    time: practiceTime,
    durationMinutes,
    days: selectedDays,
    reminderMinutesBefore: reminderMinutes,
    title: "Abele Drums Coach — Practice",
    focusArea,
  };

  function downloadToday() {
    if (!lesson) return;
    const ics = buildTodayIcs({ dateKey: todayKey(timezone), timeZone: timezone, lesson });
    downloadTextFile(`abele-today-${todayKey(timezone)}.ics`, ics);
    setDownloadSuccess("Today's practice downloaded");
    setTimeout(() => setDownloadSuccess(null), 4000);
  }

  function downloadCustomIcs() {
    if (selectedDays.length === 0) return;
    const ics = buildCustomScheduleIcs(scheduleOptions);
    downloadTextFile("abele-practice-schedule.ics", ics);
    setDownloadSuccess("Your weekly practice times downloaded");
    setTimeout(() => setDownloadSuccess(null), 4000);
  }

  function openGoogleCalendar() {
    if (selectedDays.length === 0) return;
    const url = buildGoogleCalendarUrl(scheduleOptions);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div>
        <h1 className="mt-2 text-2xl font-black md:text-3xl">Practice reminders</h1>
        <p className="mt-1 text-sm text-parchment/70">Add your practice times to your phone's calendar so it reminds you.</p>
      </div>

      {downloadSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-success animate-in fade-in">
          <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
          <span>{downloadSuccess}. Open the downloaded file to add it to your calendar.</span>
        </div>
      )}

      {/* Today's Workout Quick-Export */}
      <div className="panel p-5 md:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-gold-400" />
              <span className="font-display text-base font-bold text-gold-300">Today only</span>
            </div>
            <h2 className="text-lg font-bold">
              {lesson ? `${lesson.phaseTitle} — ${lesson.totalMinutes} min` : "Today's Practice Session"}
            </h2>
            <p className="text-xs text-parchment/60">
              {lesson
                ? `Today's ${lesson.lessonParts.length}-part practice.`
                : "Today's practice."}
            </p>
          </div>
          <button
            type="button"
            onClick={downloadToday}
            className="flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-2.5 text-sm font-bold text-charcoal-950 transition-colors hover:bg-gold-400"
          >
            <Download className="h-4 w-4" /> Add today
          </button>
        </div>
      </div>

      {/* Weekly Practice Scheduler */}
      <div className="space-y-6 panel p-5 md:p-6">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-gold-400" />
            <span className="font-display text-base font-bold text-gold-300">Every week</span>
          </div>
          <h2 className="mt-1 text-lg font-bold">Choose your practice days and time</h2>

        </div>

        {/* Days of the Week Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-parchment/70">Days</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSelectAllDays}
                className="text-xs text-gold-400 hover:text-gold-300"
              >
                All Days
              </button>
              <span className="text-xs text-charcoal-600">•</span>
              <button
                type="button"
                onClick={handleWeekdaysOnly}
                className="text-xs text-gold-400 hover:text-gold-300"
              >
                Mon–Fri
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {DAYS_MAP.map(({ code, label }) => {
              const active = selectedDays.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggleDay(code)}
                  className={`flex flex-col items-center justify-center rounded-xl border py-2.5 text-xs font-bold transition-colors ${
                    active
                      ? "border-gold-500 bg-gold-500/20 text-gold-300"
                      : "border-charcoal-800 bg-charcoal-950/40 text-parchment/40 hover:border-charcoal-700 hover:text-parchment/70"
                  }`}
                >
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          {selectedDays.length === 0 && (
            <p className="text-xs text-warning">Select at least one day to create a recurring schedule.</p>
          )}
        </div>

        {/* Time and Duration Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-parchment/70">Time</label>
            <input
              type="time"
              value={practiceTime}
              onChange={(e) => setPracticeTime(e.target.value)}
              className="w-full panel-raised px-3 py-2 text-sm text-parchment focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-parchment/70">How long</label>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full panel-raised px-3 py-2 text-sm text-parchment focus:border-gold-500 focus:outline-none"
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={90}>90 minutes</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-parchment/70">
              <span className="inline-flex items-center gap-1">
                <Bell className="h-3 w-3 text-gold-400" /> Remind me
              </span>
            </label>
            <select
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value))}
              className="w-full panel-raised px-3 py-2 text-sm text-parchment focus:border-gold-500 focus:outline-none"
            >
              <option value={0}>When it starts</option>
              <option value={5}>5 minutes before</option>
              <option value={10}>10 minutes before</option>
              <option value={15}>15 minutes before</option>
              <option value={30}>30 minutes before</option>
              <option value={60}>1 hour before</option>
            </select>
          </div>
        </div>

        {/* Focus Area */}
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-parchment/70">What to practise (optional)</label>
          <input
            type="text"
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder="e.g. Rudiments and grooves"
            className="w-full panel-raised px-3 py-2 text-sm text-parchment focus:border-gold-500 focus:outline-none"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          <button
            type="button"
            disabled={selectedDays.length === 0}
            onClick={openGoogleCalendar}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-gold-500/50 bg-gold-500/10 px-4 py-3 text-sm font-bold text-gold-300 transition-colors hover:bg-gold-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ExternalLink className="h-4 w-4" /> Add to Google Calendar
          </button>

          <button
            type="button"
            disabled={selectedDays.length === 0}
            onClick={downloadCustomIcs}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-3 text-sm font-bold text-charcoal-950 transition-colors hover:bg-gold-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4" /> Add to iPhone or other calendar
          </button>
        </div>
      </div>
    </div>
  );
}
