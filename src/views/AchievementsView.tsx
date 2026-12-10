import React, { useMemo, useState } from 'react';
import {
  Atom,
  Award,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Compass,
  Feather,
  Flame,
  Gauge,
  Lock,
  Navigation,
  PlaneTakeoff,
  Radar,
  ShieldCheck,
  Sigma,
  Trophy,
} from 'lucide-react';
import { MilestoneCategory } from '../types/models';
import { MilestonesSummary } from '../utils/analyticsEngine';
import { formatStudyDateShort } from '../utils/dateBoundary';

interface AchievementsViewProps {
  milestonesSummary: MilestonesSummary;
  newlyUnlockedIds?: string[];
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  PlaneTakeoff,
  Compass,
  Radar,
  CalendarCheck,
  CheckCircle2,
  Flame,
  Atom,
  Sigma,
  Feather,
  Award,
  Clock,
  Navigation,
  ShieldCheck,
  Gauge,
  Trophy,
};

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  milestonesSummary,
  newlyUnlockedIds = [],
}) => {
  const [category, setCategory] = useState<'all' | MilestoneCategory>('all');

  const filtered = useMemo(() => {
    if (category === 'all') return milestonesSummary.milestones;
    return milestonesSummary.milestones.filter((m) => m.category === category);
  }, [milestonesSummary.milestones, category]);

  const newlyUnlockedSet = useMemo(
    () => new Set(newlyUnlockedIds),
    [newlyUnlockedIds]
  );

  const { nextMilestone } = milestonesSummary;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
          AAI ATC Preparation Recognition
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight text-slate-50">
          ATC Flight Milestones
        </h1>
      </div>

      {/* Summary & Next Milestone Radar Banner */}
      <div className="surface-card atc-radar-grid relative overflow-hidden p-6 sm:p-7">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)]">
              <Radar className="h-3.5 w-3.5" />
              Finalized Flight Log
            </div>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono-timer text-4xl font-semibold text-slate-50">
                {milestonesSummary.unlockedCount}
                <span className="text-xl text-slate-500">
                  /{milestonesSummary.totalCount}
                </span>
              </span>
              <span className="text-sm text-slate-400">Milestones Cleared</span>
            </div>

            <p className="mt-2 text-xs text-slate-400">
              <strong className="font-mono-timer text-slate-200">
                {milestonesSummary.totalFinalizedHours} hrs
              </strong>{' '}
              logged in finalized daily reports toward the 1,000-hour ATC Mission.
            </p>
          </div>

          {nextMilestone && (
            <div className="rounded-xl border border-white/[0.08] bg-[#07090d]/70 p-4 lg:col-span-6">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium uppercase tracking-wider text-[var(--accent)]">
                  Next Milestone on Radar
                </span>
                <span className="font-mono-timer text-slate-300">
                  {nextMilestone.currentValue} / {nextMilestone.targetValue}{' '}
                  {nextMilestone.unit}
                </span>
              </div>
              <div className="mt-1.5 font-display text-base font-semibold text-slate-100">
                {nextMilestone.title}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                {nextMilestone.description}
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                  style={{ width: `${nextMilestone.progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-[#0d1117] p-1 text-xs">
          {(
            [
              ['all', 'All Milestones'],
              ['daily', 'Daily'],
              ['weekly', 'Weekly'],
              ['subject', 'Subjects'],
              ['lifetime', 'Lifetime'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setCategory(key)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                category === key
                  ? 'bg-[var(--accent)] text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Milestones Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((m) => {
          const IconComp = ICON_MAP[m.icon] ?? Award;
          const isNew = newlyUnlockedSet.has(m.id);
          return (
            <div
              key={m.id}
              className={`surface-card flex flex-col justify-between p-5 transition ${
                isNew ? 'animate-milestone-unlock' : ''
              } ${
                m.unlocked
                  ? 'border-[var(--accent)]/40 bg-[#10171f]'
                  : 'opacity-85'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                      m.unlocked
                        ? 'border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-white/10 bg-white/[0.03] text-slate-500'
                    }`}
                  >
                    <IconComp className="h-5 w-5" />
                  </div>

                  {m.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Cleared{' '}
                      {m.completedDate
                        ? formatStudyDateShort(m.completedDate)
                        : ''}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-400 capitalize">
                      <Lock className="h-3 w-3" />
                      {m.category}
                    </span>
                  )}
                </div>

                <h3 className="font-display mt-4 text-base font-semibold text-slate-100">
                  {m.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {m.description}
                </p>
              </div>

              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="capitalize text-slate-500">{m.category}</span>
                  <span className="font-mono-timer text-slate-300">
                    {Math.min(m.currentValue, m.targetValue)} / {m.targetValue}{' '}
                    {m.unit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${m.progressPct}%`,
                      backgroundColor: m.unlocked ? '#34d399' : 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
