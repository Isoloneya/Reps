'use client';

import { useEffect, useState } from 'react';
import {
  aggregateWeeklyVolume,
  calculateSetVolume,
  calculateWorkoutVolume,
  MUSCLE_GROUP_LABELS,
  type MuscleGroup,
} from '@reps/shared';
import { Activity, BarChart3, Dumbbell, Flame } from 'lucide-react';
import { WeeklyVolumeChart } from '@/components/WeeklyVolumeChart';
import {
  fetchDashboardSnapshot,
  type DashboardSnapshot,
} from '@/lib/repository';

export default function StatsPage() {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);

  useEffect(() => {
    fetchDashboardSnapshot().then(setSnapshot);
  }, []);

  if (!snapshot) {
    return (
      <div className="py-16 text-center text-slate-400">
        Обчислення загальної статистики...
      </div>
    );
  }

  const completedWorkouts = snapshot.workouts.filter(
    (w) => w.finished_at !== null
  );
  const workingSets = snapshot.workoutSets.filter(
    (s) => s.is_completed && s.kind === 'working'
  );
  const totalVolume = calculateWorkoutVolume(workingSets);
  const weeklyData = aggregateWeeklyVolume(
    snapshot.workouts,
    snapshot.workoutSets
  );

  // Volume distribution by muscle group
  const exerciseMap = new Map(snapshot.exercises.map((e) => [e.id, e]));
  const volumeByGroup = new Map<MuscleGroup, number>();
  for (const s of workingSets) {
    const ex = exerciseMap.get(s.exercise_id);
    if (!ex) continue;
    const vol = calculateSetVolume(s.weight, s.reps, s.kind);
    volumeByGroup.set(
      ex.muscle_group,
      Math.round(((volumeByGroup.get(ex.muscle_group) ?? 0) + vol) * 100) / 100
    );
  }

  const groupRows = Array.from(volumeByGroup.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          Загальна статистика та об&apos;єм за тижнями
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Сумарний прогрес, щотижневий тоннаж і розподіл навантаження за групами м&apos;язів
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-2 text-xs text-indigo-300">
            <Activity className="h-4 w-4" /> Завершено тренувань
          </div>
          <div className="mt-2 text-3xl font-bold text-white">
            {completedWorkouts.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <Flame className="h-4 w-4" /> Загальний тоннаж
          </div>
          <div className="mt-2 text-3xl font-bold text-white">
            {totalVolume.toLocaleString('uk-UA')} кг
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-2 text-xs text-amber-300">
            <Dumbbell className="h-4 w-4" /> Робочих підходів
          </div>
          <div className="mt-2 text-3xl font-bold text-white">
            {workingSets.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-2 text-xs text-sky-300">
            <BarChart3 className="h-4 w-4" /> Середній об&apos;єм сесії
          </div>
          <div className="mt-2 text-3xl font-bold text-white">
            {completedWorkouts.length > 0
              ? Math.round(
                  totalVolume / completedWorkouts.length
                ).toLocaleString('uk-UA')
              : 0}{' '}
            кг
          </div>
        </div>
      </div>

      <WeeklyVolumeChart data={weeklyData} />

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="mb-4 text-lg font-semibold text-white">
          Розподіл об&apos;єму за групами м&apos;язів
        </h2>
        <div className="space-y-3">
          {groupRows.map(([group, vol]) => {
            const pct =
              totalVolume > 0 ? Math.round((vol / totalVolume) * 100) : 0;
            return (
              <div key={group}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-200">
                    {MUSCLE_GROUP_LABELS[group]}
                  </span>
                  <span className="text-xs text-slate-400">
                    {vol.toLocaleString('uk-UA')} кг ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
