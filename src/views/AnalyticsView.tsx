import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Flame,
  HeartPulse,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  AppSettings,
  DailyReport,
  StudySession,
  Subject,
} from '../types/models';
import {
  computeOverallAnalytics,
  computeSubjectAnalytics,
  computeWeeklyReview,
  getFinalizedReportsMap,
} from '../utils/analyticsEngine';
import {
  addDays,
  formatDurationHM,
  formatHoursDecimal,
  formatStudyDateShort,
  getDateRangeList,
  getMonthBounds,
  getWeekBounds,
  getYearBounds,
  msToHours,
} from '../utils/dateBoundary';

type RangePreset = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

interface AnalyticsViewProps {
  currentStudyDate: string;
  subjects: Subject[];
  sessions: StudySession[];
  dailyReports: DailyReport[];
  settings: AppSettings;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  currentStudyDate,
  subjects,
  sessions,
  dailyReports,
  settings,
}) => {
  const [preset, setPreset] = useState<RangePreset>('weekly');
  const [customStart, setCustomStart] = useState(() =>
    addDays(currentStudyDate, -13)
  );
  const [customEnd, setCustomEnd] = useState(currentStudyDate);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id ?? ''
  );
  const [reviewWeekOffset, setReviewWeekOffset] = useState(0);

  const { startDate, endDate } = useMemo(() => {
    if (preset === 'daily') {
      return { startDate: currentStudyDate, endDate: currentStudyDate };
    }
    if (preset === 'weekly') {
      return getWeekBounds(currentStudyDate);
    }
    if (preset === 'monthly') {
      return getMonthBounds(currentStudyDate);
    }
    if (preset === 'yearly') {
      return getYearBounds(currentStudyDate);
    }
    return {
      startDate: customStart <= customEnd ? customStart : customEnd,
      endDate: customStart <= customEnd ? customEnd : customStart,
    };
  }, [preset, currentStudyDate, customStart, customEnd]);

  const overall = useMemo(
    () =>
      computeOverallAnalytics(
        dailyReports,
        subjects,
        settings,
        startDate,
        endDate,
        currentStudyDate
      ),
    [dailyReports, subjects, settings, startDate, endDate, currentStudyDate]
  );

  const activeSubjects = useMemo(
    () => subjects.filter((s) => !s.archived),
    [subjects]
  );

  const inspectedSubject = useMemo(
    () =>
      subjects.find((s) => s.id === selectedSubjectId) ??
      activeSubjects[0] ??
      subjects[0],
    [subjects, activeSubjects, selectedSubjectId]
  );

  const subjectStats = useMemo(() => {
    if (!inspectedSubject) return null;
    // For daily single-day view, show at least 14 days for subject trend context
    const trendStart =
      preset === 'daily' ? addDays(currentStudyDate, -13) : startDate;
    return computeSubjectAnalytics(
      inspectedSubject,
      dailyReports,
      sessions,
      trendStart,
      endDate,
      currentStudyDate
    );
  }, [
    inspectedSubject,
    dailyReports,
    sessions,
    preset,
    currentStudyDate,
    startDate,
    endDate,
  ]);

  const reviewRefDate = useMemo(
    () => addDays(currentStudyDate, reviewWeekOffset * 7),
    [currentStudyDate, reviewWeekOffset]
  );
  const weeklyReview = useMemo(
    () =>
      computeWeeklyReview(
        dailyReports,
        subjects,
        settings,
        reviewRefDate,
        currentStudyDate
      ),
    [dailyReports, subjects, settings, reviewRefDate, currentStudyDate]
  );

  // GitHub-style annual heatmap (last 26 weeks = 182 days ending on currentStudyDate)
  const heatmapWeeks = useMemo(() => {
    const finalizedMap = getFinalizedReportsMap(dailyReports);
    const endD = currentStudyDate;
    const rawStart = addDays(endD, -181);
    const { startDate: alignedStart } = getWeekBounds(rawStart);
    const dates = getDateRangeList(alignedStart, endD);

    const weeks: {
      dateStr: string;
      hours: number;
      isSickDay: boolean;
      isFinalized: boolean;
      metMin: boolean;
    }[][] = [];

    for (let i = 0; i < dates.length; i += 7) {
      const slice = dates.slice(i, i + 7).map((dateStr) => {
        const rep = finalizedMap.get(dateStr);
        const hours = rep && !rep.isSickDay ? msToHours(rep.totalRecordedMs) : 0;
        return {
          dateStr,
          hours,
          isSickDay: Boolean(rep?.isSickDay),
          isFinalized: Boolean(rep),
          metMin:
            Boolean(rep) &&
            !rep?.isSickDay &&
            hours >= settings.minDailyHours,
        };
      });
      weeks.push(slice);
    }
    return weeks;
  }, [dailyReports, currentStudyDate, settings.minDailyHours]);

  const trendChartData = useMemo(() => {
    return overall.dailySeries.map((d) => ({
      label: formatStudyDateShort(d.studyDate),
      studyDate: d.studyDate,
      hours: d.hours,
      goalMet:
        d.isFinalized && !d.isSickDay && d.hours >= settings.minDailyHours ? 1 : 0,
      isSickDay: d.isSickDay,
    }));
  }, [overall.dailySeries, settings.minDailyHours]);

  return (
    <div className="space-y-6">
      {/* Header + Filter Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
            Finalized Report Intelligence
          </p>
          <h1 className="font-display mt-1 text-3xl tracking-tight text-zinc-100">
            Analytics & Insights
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-white/10 bg-[#111114] p-1 text-xs">
            {(
              [
                ['daily', 'Today'],
                ['weekly', 'This Week'],
                ['monthly', 'This Month'],
                ['yearly', 'This Year'],
                ['custom', 'Custom'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setPreset(key)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  preset === key
                    ? 'bg-[var(--accent)] text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111114] px-3 py-1.5 text-xs">
              <Calendar className="h-3.5 w-3.5 text-zinc-400" />
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="bg-transparent text-zinc-200 focus:outline-none"
              />
              <span className="text-zinc-500">→</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="bg-transparent text-zinc-200 focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Overall KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-6">
        <div className="surface-card p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500">
            Total Hours
          </div>
          <div className="font-mono-timer mt-1.5 text-2xl font-semibold text-zinc-100">
            {formatHoursDecimal(overall.totalMs)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            {overall.activeStudyDays} active days
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500">
            Calendar-Day Avg
          </div>
          <div className="font-mono-timer mt-1.5 text-2xl font-semibold text-zinc-100">
            {formatHoursDecimal(overall.calendarDayAverageMs)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            Across {overall.effectiveCalendarDays} non-sick days
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500">
            Active-Day Avg
          </div>
          <div className="font-mono-timer mt-1.5 text-2xl font-semibold text-[var(--accent-text)]">
            {formatHoursDecimal(overall.activeDayAverageMs)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            Days with &gt;0m studied
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500">
            Goal Completion
          </div>
          <div className="font-mono-timer mt-1.5 text-2xl font-semibold text-emerald-400">
            {overall.goalCompletionPct}%
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            {overall.goalAchievedDays} min · {overall.targetAchievedDays} target
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500">
            Best / Lowest Day
          </div>
          <div className="font-mono-timer mt-1.5 text-lg font-semibold text-zinc-100">
            {overall.highestDay ? formatHoursDecimal(overall.highestDay.ms) : '—'}
            <span className="mx-1 text-zinc-600">/</span>
            {overall.lowestDay ? formatHoursDecimal(overall.lowestDay.ms) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500 truncate">
            {overall.highestDay ? overall.highestDay.studyDate : 'No finalized data'}
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500">
            Streaks & Sick Days
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-400" />
            <span className="font-mono-timer text-xl font-semibold text-zinc-100">
              {overall.streaks.currentStreak}d
            </span>
            <span className="text-xs text-zinc-500">
              (best {overall.streaks.longestStreak}d)
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-sky-300">
            <HeartPulse className="h-3 w-3" />
            {overall.sickDaysCount} sick days in range
          </div>
        </div>
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Study Trend Area Chart */}
        <div className="surface-card p-6 xl:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Daily Study Hours Trend
              </h2>
              <p className="text-xs text-zinc-500">
                Dashed lines mark your {settings.minDailyHours}h minimum and{' '}
                {settings.targetDailyHours}h target
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendChartData}>
                <defs>
                  <linearGradient id="studyHoursGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2ec486" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#2ec486" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  unit="h"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0d1117',
                    border: '1px solid rgba(148,163,184,0.18)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={settings.minDailyHours}
                  stroke="#e5a93c"
                  strokeDasharray="4 4"
                />
                <ReferenceLine
                  y={settings.targetDailyHours}
                  stroke="#2dd4bf"
                  strokeDasharray="4 4"
                />
                <Area
                  type="monotone"
                  dataKey="hours"
                  name="Hours"
                  stroke="#2ec486"
                  strokeWidth={2}
                  fill="url(#studyHoursGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Subject Time Distribution Donut */}
        <div className="surface-card p-6 xl:col-span-4">
          <h2 className="text-base font-semibold text-zinc-100">
            Subject Distribution
          </h2>
          <p className="text-xs text-zinc-500">Share of finalized study time</p>

          {overall.totalMs === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-zinc-500">
              No finalized study hours in this date range yet.
            </div>
          ) : (
            <div className="mt-2">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={overall.subjectBreakdown.filter((s) => s.totalMs > 0)}
                      dataKey="totalMs"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {overall.subjectBreakdown
                        .filter((s) => s.totalMs > 0)
                        .map((entry) => (
                          <Cell key={entry.subjectId} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => formatDurationHM(val)}
                      contentStyle={{
                        backgroundColor: '#141418',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 space-y-1.5">
                {overall.subjectBreakdown.slice(0, 6).map((s) => (
                  <div
                    key={s.subjectId}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 text-zinc-300">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.name}
                    </span>
                    <span className="font-mono-timer text-zinc-400">
                      {formatHoursDecimal(s.totalMs)} ({s.sharePct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subject Comparison + GitHub Heatmap */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Subject Comparison Bar Chart */}
        <div className="surface-card p-6 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Subject Comparison
              </h2>
              <p className="text-xs text-zinc-500">Total hours per subject</p>
            </div>
            <BarChart3 className="h-4 w-4 text-[var(--accent)]" />
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={overall.subjectBreakdown.map((s) => ({
                  name: s.name,
                  hours: Number(msToHours(s.totalMs).toFixed(2)),
                  color: s.color,
                }))}
                margin={{ left: 10, right: 16 }}
              >
                <CartesianGrid
                  stroke="rgba(255,255,255,0.05)"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  stroke="#71717a"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  unit="h"
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  stroke="#a1a1aa"
                  fontSize={11}
                  width={84}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141418',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="hours" name="Hours" radius={[0, 6, 6, 0]}>
                  {overall.subjectBreakdown.map((s) => (
                    <Cell key={s.subjectId} fill={s.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* GitHub-style Study Heatmap */}
        <div className="surface-card p-6 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Consistency Heatmap (6 Months)
              </h2>
              <p className="text-xs text-zinc-500">
                Finalized study intensity · Sick days marked distinctly in blue
              </p>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
              <span>Less</span>
              <span className="h-2.5 w-2.5 rounded-sm bg-zinc-800" />
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]/30" />
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]/60" />
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" />
              <span>More</span>
              <span className="ml-2 h-2.5 w-2.5 rounded-sm bg-sky-500/70" />
              <span>Sick</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="inline-flex gap-1">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1">
                  {week.map((day) => {
                    let cls = 'bg-zinc-900 border border-white/[0.04]';
                    if (day.isSickDay) {
                      cls = 'bg-sky-500/65 border border-sky-400/50';
                    } else if (day.isFinalized && day.hours > 0) {
                      if (day.hours >= settings.targetDailyHours) {
                        cls = 'bg-[var(--accent)]';
                      } else if (day.hours >= settings.minDailyHours) {
                        cls = 'bg-[var(--accent)]/65';
                      } else {
                        cls = 'bg-[var(--accent)]/30';
                      }
                    }
                    return (
                      <div
                        key={day.dateStr}
                        title={
                          day.isSickDay
                            ? `${day.dateStr}: Sick Day (Exempt)`
                            : day.isFinalized
                              ? `${day.dateStr}: ${day.hours.toFixed(1)}h`
                              : `${day.dateStr}: No finalized report`
                        }
                        className={`h-3.5 w-3.5 rounded-[3px] transition hover:scale-125 ${cls}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Weekly Review & Planned vs Actual */}
      <div className="surface-card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
              <Target className="h-3.5 w-3.5" />
              <span>Weekly Review & Planned vs Actual</span>
            </div>
            <h2 className="font-display mt-1 text-2xl text-zinc-100">
              {formatStudyDateShort(weeklyReview.weekStart)} –{' '}
              {formatStudyDateShort(weeklyReview.weekEnd)}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setReviewWeekOffset((w) => w - 1)}
              className="rounded-lg border border-white/10 p-1.5 text-zinc-300 hover:bg-white/5"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setReviewWeekOffset(0)}
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-300 hover:bg-white/5"
            >
              Current Week
            </button>
            <button
              onClick={() => setReviewWeekOffset((w) => Math.min(0, w + 1))}
              className="rounded-lg border border-white/10 p-1.5 text-zinc-300 hover:bg-white/5"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Weekly Automated Summary */}
          <div className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 lg:col-span-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-zinc-500">Weekly Total</div>
                <div className="font-mono-timer mt-0.5 text-2xl font-semibold text-zinc-100">
                  {formatHoursDecimal(weeklyReview.totalMs)}
                </div>
                <div className="text-[11px] text-zinc-500">
                  Target: {settings.weeklyTargetHours}h ({weeklyReview.completionPct}%)
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Daily Avg (Active / Cal)</div>
                <div className="font-mono-timer mt-0.5 text-lg font-semibold text-zinc-200">
                  {formatHoursDecimal(weeklyReview.activeDailyAvgMs)} /{' '}
                  {formatHoursDecimal(weeklyReview.calendarDailyAvgMs)}
                </div>
                <div className="text-[11px] text-zinc-500">
                  {weeklyReview.goalDays} goal days · {weeklyReview.sickDays} sick
                </div>
              </div>
            </div>

            <div className="border-t border-white/[0.06] pt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Strongest Subject:</span>
                <span className="font-medium text-emerald-300">
                  {weeklyReview.strongestSubject
                    ? `${weeklyReview.strongestSubject.name} (${formatHoursDecimal(weeklyReview.strongestSubject.ms)})`
                    : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Needs Attention:</span>
                <span className="font-medium text-amber-300">
                  {weeklyReview.weakestSubject
                    ? `${weeklyReview.weakestSubject.name} (${formatHoursDecimal(weeklyReview.weakestSubject.ms)})`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Planned vs Actual per Subject */}
          <div className="space-y-3 lg:col-span-7">
            <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Planned vs Actual Hours by Subject
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {weeklyReview.plannedVsActual.map((item) => (
                <div
                  key={item.subjectId}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-zinc-200">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono-timer text-zinc-300">
                      {(item.actualMinutes / 60).toFixed(1)}h /{' '}
                      {(item.plannedMinutes / 60).toFixed(1)}h
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, item.completionPct)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Subject-Specific Deep Dive */}
      {subjectStats && (
        <div className="surface-card p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Subject-Specific Analytics
              </h2>
              <p className="text-xs text-zinc-500">
                Deep metrics & trend for a single subject
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {subjects.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSubjectId(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    inspectedSubject?.id === s.id
                      ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)] text-zinc-100'
                      : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6 mb-5">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[11px] text-zinc-500">Total Hours</div>
              <div className="font-mono-timer mt-1 text-lg font-semibold text-zinc-100">
                {formatHoursDecimal(subjectStats.totalMs)}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[11px] text-zinc-500">Active / Cal Avg</div>
              <div className="font-mono-timer mt-1 text-sm font-semibold text-zinc-100">
                {formatHoursDecimal(subjectStats.activeDailyAvgMs)} /{' '}
                {formatHoursDecimal(subjectStats.calendarDailyAvgMs)}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[11px] text-zinc-500">Weekly / Monthly Avg</div>
              <div className="font-mono-timer mt-1 text-sm font-semibold text-zinc-100">
                {formatHoursDecimal(subjectStats.weeklyAvgMs)} /{' '}
                {formatHoursDecimal(subjectStats.monthlyAvgMs)}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[11px] text-zinc-500">Sessions</div>
              <div className="font-mono-timer mt-1 text-lg font-semibold text-zinc-100">
                {subjectStats.sessionCount}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[11px] text-zinc-500">Best / Lowest Day</div>
              <div className="font-mono-timer mt-1 text-sm font-semibold text-zinc-100">
                {subjectStats.highestDay
                  ? formatHoursDecimal(subjectStats.highestDay.ms)
                  : '—'}{' '}
                /{' '}
                {subjectStats.lowestDay
                  ? formatHoursDecimal(subjectStats.lowestDay.ms)
                  : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[11px] text-zinc-500">Consistency</div>
              <div className="font-mono-timer mt-1 text-lg font-semibold text-emerald-400">
                {subjectStats.consistencyPct}%
              </div>
            </div>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectStats.trendSeries}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis
                  dataKey="studyDate"
                  tickFormatter={(v) => formatStudyDateShort(v)}
                  stroke="#71717a"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#71717a"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  unit="h"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141418',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="hours"
                  name={subjectStats.subjectName}
                  fill={subjectStats.color}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
