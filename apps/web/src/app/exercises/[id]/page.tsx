'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  computePersonalRecords,
  MUSCLE_GROUP_LABELS,
  type ExerciseProgressPoint,
} from '@reps/shared';
import { ArrowLeft, Award, Flame, TrendingUp, Trophy } from 'lucide-react';
import { ExerciseProgressCharts } from '@/components/ExerciseProgressCharts';
import {
  fetchDashboardSnapshot,
  fetchExerciseProgressSeries,
  type DashboardSnapshot,
} from '@/lib/repository';

export default function ExerciseProgressPage() {
  const params = useParams<{ id: string }>();
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [series, setSeries] = useState<ExerciseProgressPoint[]>([]);

  useEffect(() => {
    fetchDashboardSnapshot().then(async (snap) => {
      setSnapshot(snap);
      const pts = await fetchExerciseProgressSeries(
        params.id,
        snap.workouts,
        snap.workoutSets
      );
      setSeries(pts);
    });
  }, [params.id]);

  if (!snapshot) {
    return (
      <div className="py-16 text-center text-slate-400">
        Завантаження прогресу за вправою...
      </div>
    );
  }

  const exercise = snapshot.exercises.find((e) => e.id === params.id);
  if (!exercise) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
        <p className="text-slate-300">Вправу не знайдено.</p>
        <Link
          href="/exercises"
          className="mt-3 inline-block text-sm text-indigo-400"
        >
          ← До каталогу вправ
        </Link>
      </div>
    );
  }

  const pr = computePersonalRecords(exercise.id, snapshot.workoutSets);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/exercises"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> До каталогу вправ
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            {exercise.name}
          </h1>
          <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300">
            {MUSCLE_GROUP_LABELS[exercise.muscle_group]}
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-xs text-amber-300">
            <Trophy className="h-4 w-4" /> Максимальна робоча вага
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {pr.maxWeight} {exercise.weight_unit}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <TrendingUp className="h-4 w-4" /> Орієнтовний 1ПМ
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {pr.maxEstimated1RM} {exercise.weight_unit}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-xs text-indigo-300">
            <Award className="h-4 w-4" /> Кращий підхід за об&apos;ємом
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {pr.maxSetVolume} {exercise.weight_unit}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-xs text-rose-300">
            <Flame className="h-4 w-4" /> Макс. тоннаж за тренування
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {pr.maxSessionVolume} {exercise.weight_unit}
          </div>
        </div>
      </div>

      <ExerciseProgressCharts
        series={series}
        weightUnit={exercise.weight_unit}
      />

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="mb-4 text-base font-semibold text-white">
          Історія сесій за вправою
        </h2>

        <div className="hidden md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th className="pb-3">Дата</th>
                <th className="pb-3">Робочих підходів</th>
                <th className="pb-3">Макс. вага</th>
                <th className="pb-3">Орієнтовний 1ПМ</th>
                <th className="pb-3">Об&apos;єм сесії</th>
                <th className="pb-3">Рекорди</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {[...series].reverse().map((point) => (
                <tr key={point.workoutId}>
                  <td className="py-3 text-slate-300">
                    <Link
                      href={`/workouts/${point.workoutId}`}
                      className="hover:text-indigo-400"
                    >
                      {point.date}
                    </Link>
                  </td>
                  <td className="py-3 text-slate-300">{point.setsCount}</td>
                  <td className="py-3 font-semibold text-white">
                    {point.maxWeight} {exercise.weight_unit}
                  </td>
                  <td className="py-3 text-emerald-400">
                    {point.bestEstimated1RM} {exercise.weight_unit}
                  </td>
                  <td className="py-3 text-slate-200">
                    {point.sessionVolume} {exercise.weight_unit}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {point.isWeightRecord && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-medium text-amber-300">
                          Рекорд ваги
                        </span>
                      )}
                      {point.isVolumeRecord && (
                        <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-xs font-medium text-indigo-300">
                          Рекорд об&apos;єму
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-3 md:hidden">
          {[...series].reverse().map((point) => (
            <Link
              key={point.workoutId}
              href={`/workouts/${point.workoutId}`}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{point.date}</span>
                {point.isWeightRecord && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                    Рекорд ваги
                  </span>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="font-semibold text-white">
                  Макс: {point.maxWeight} {exercise.weight_unit}
                </span>
                <span className="text-emerald-400">
                  1ПМ: {point.bestEstimated1RM} {exercise.weight_unit}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
