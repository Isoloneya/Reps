'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  calculateWorkoutVolume,
  type WorkoutSet,
} from '@reps/shared';
import {
  Calendar,
  ChevronRight,
  Clock,
  Dumbbell,
  Play,
  Trash2,
} from 'lucide-react';
import {
  fetchDashboardSnapshot,
  softDeleteWorkout,
  type DashboardSnapshot,
} from '@/lib/repository';

export default function WorkoutsHistoryPage() {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);

  async function load() {
    const data = await fetchDashboardSnapshot();
    setSnapshot(data);
  }

  useEffect(() => {
    load();
  }, []);

  if (!snapshot) {
    return (
      <div className="py-16 text-center text-slate-400">
        Завантаження історії тренувань...
      </div>
    );
  }

  const setsByWorkout = new Map<string, WorkoutSet[]>();
  for (const s of snapshot.workoutSets) {
    const arr = setsByWorkout.get(s.workout_id) ?? [];
    arr.push(s);
    setsByWorkout.set(s.workout_id, arr);
  }

  const exerciseById = new Map(snapshot.exercises.map((e) => [e.id, e]));

  async function handleDelete(id: string) {
    if (!window.confirm('Видалити тренування з історії (м’яке видалення)?')) {
      return;
    }
    await softDeleteWorkout(id);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Історія тренувань
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Усі завершені силові сесії, тоннаж та виконані підходи
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/templates"
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white"
          >
            Шаблони ({snapshot.templates.length})
          </Link>
          <Link
            href="/workouts/active"
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500"
          >
            <Play className="h-4 w-4" />
            Почати тренування
          </Link>
        </div>
      </div>

      {/* Quick start from templates */}
      {snapshot.templates.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {snapshot.templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
            >
              <div>
                <div className="text-xs font-medium text-indigo-400">
                  Швидкий старт за шаблоном
                </div>
                <div className="mt-0.5 font-semibold text-white">{tpl.name}</div>
                <div className="mt-1 text-xs text-slate-400">
                  Вправ: {tpl.items.length}
                </div>
              </div>
              <Link
                href={`/workouts/active?template=${tpl.id}`}
                className="rounded-xl bg-indigo-600/20 px-3 py-2 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-600 hover:text-white"
              >
                Старт →
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Desktop Table (AC-03: таблиці на десктопі, картки на мобільних) */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-900 text-xs uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3.5">Дата</th>
              <th className="px-5 py-3.5">Тренування</th>
              <th className="px-5 py-3.5">Вправи</th>
              <th className="px-5 py-3.5">Тривалість</th>
              <th className="px-5 py-3.5">Робочий об&apos;єм</th>
              <th className="px-5 py-3.5 text-right">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {snapshot.workouts.map((workout) => {
              const sets = setsByWorkout.get(workout.id) ?? [];
              const volume = calculateWorkoutVolume(sets);
              const exerciseNames = Array.from(
                new Set(
                  sets.map(
                    (s) => exerciseById.get(s.exercise_id)?.name ?? 'Вправа'
                  )
                )
              );
              const durationMin = workout.finished_at
                ? Math.max(
                    1,
                    Math.round(
                      (Date.parse(workout.finished_at) -
                        Date.parse(workout.started_at)) /
                        60000
                    )
                  )
                : null;

              return (
                <tr
                  key={workout.id}
                  className="transition hover:bg-slate-800/40"
                >
                  <td className="whitespace-nowrap px-5 py-4 text-slate-300">
                    {new Date(workout.started_at).toLocaleDateString('uk-UA', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-5 py-4 font-semibold text-white">
                    <Link
                      href={`/workouts/${workout.id}`}
                      className="hover:text-indigo-400"
                    >
                      {workout.title}
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-400">
                    {exerciseNames.slice(0, 3).join(', ')}
                    {exerciseNames.length > 3
                      ? ` +${exerciseNames.length - 3}`
                      : ''}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-slate-300">
                    {durationMin ? `${durationMin} хв` : 'Активне'}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 font-semibold text-emerald-400">
                    {volume.toLocaleString('uk-UA')} кг
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/workouts/${workout.id}`}
                        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500 hover:text-white"
                      >
                        Деталі
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(workout.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/50 hover:text-rose-300"
                        title="Видалити"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards (AC-03: таблиці перетворюються на картки) */}
      <div className="grid gap-3 md:hidden">
        {snapshot.workouts.map((workout) => {
          const sets = setsByWorkout.get(workout.id) ?? [];
          const volume = calculateWorkoutVolume(sets);
          const durationMin = workout.finished_at
            ? Math.max(
                1,
                Math.round(
                  (Date.parse(workout.finished_at) -
                    Date.parse(workout.started_at)) /
                    60000
                )
              )
            : null;

          return (
            <Link
              key={workout.id}
              href={`/workouts/${workout.id}`}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-indigo-500/50"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-white">{workout.title}</h3>
                  <div className="mt-1 flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(workout.started_at).toLocaleDateString('uk-UA')}
                    </span>
                    {durationMin && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {durationMin} хв
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-500" />
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                <span className="flex items-center gap-1 text-slate-300">
                  <Dumbbell className="h-3.5 w-3.5 text-indigo-400" />
                  Підходів: {sets.length}
                </span>
                <span className="font-semibold text-emerald-400">
                  {volume.toLocaleString('uk-UA')} кг
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
