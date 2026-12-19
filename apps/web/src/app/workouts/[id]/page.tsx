'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  calculateSetVolume,
  calculateWorkoutVolume,
  computePersonalRecords,
  estimateOneRepMax,
  MUSCLE_GROUP_LABELS,
  SET_KIND_LABELS,
  type WorkoutSet,
} from '@reps/shared';
import { ArrowLeft, Award, Trash2 } from 'lucide-react';
import {
  fetchDashboardSnapshot,
  softDeleteWorkout,
  type DashboardSnapshot,
} from '@/lib/repository';

export default function WorkoutDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);

  useEffect(() => {
    fetchDashboardSnapshot().then(setSnapshot);
  }, []);

  if (!snapshot) {
    return (
      <div className="py-16 text-center text-slate-400">
        Завантаження деталей тренування...
      </div>
    );
  }

  const workout = snapshot.workouts.find((w) => w.id === params.id);
  if (!workout) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
        <p className="text-slate-300">Тренування не знайдено.</p>
        <Link
          href="/workouts"
          className="mt-4 inline-block text-sm font-medium text-indigo-400"
        >
          ← До історії тренувань
        </Link>
      </div>
    );
  }

  const sets = snapshot.workoutSets
    .filter((s) => s.workout_id === workout.id)
    .sort((a, b) => a.position - b.position);

  const grouped = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    const arr = grouped.get(s.exercise_id) ?? [];
    arr.push(s);
    grouped.set(s.exercise_id, arr);
  }

  const exerciseMap = new Map(snapshot.exercises.map((e) => [e.id, e]));
  const totalVolume = calculateWorkoutVolume(sets);

  async function handleDelete() {
    if (!workout) return;
    if (!window.confirm('Видалити це тренування?')) return;
    await softDeleteWorkout(workout.id);
    router.push('/workouts');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/workouts"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Назад до історії
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            {workout.title}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {new Date(workout.started_at).toLocaleString('uk-UA', {
              dateStyle: 'long',
              timeStyle: 'short',
            })}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-2 text-right">
            <div className="text-[11px] text-emerald-300">Робочий об&apos;єм</div>
            <div className="text-lg font-bold text-white">
              {totalVolume.toLocaleString('uk-UA')} кг
            </div>
          </div>
          <button
            type="button"
            onClick={handleDelete}
            className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs font-medium text-rose-300 hover:bg-rose-900/50"
          >
            <Trash2 className="h-4 w-4" /> Видалити
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {Array.from(grouped.entries()).map(([exerciseId, exSets]) => {
          const exercise = exerciseMap.get(exerciseId);
          const pr = computePersonalRecords(exerciseId, snapshot.workoutSets);

          return (
            <div
              key={exerciseId}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link
                    href={`/exercises/${exerciseId}`}
                    className="text-lg font-semibold text-white hover:text-indigo-400"
                  >
                    {exercise?.name ?? 'Вправа'}
                  </Link>
                  {exercise && (
                    <span className="ml-2 rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                      {MUSCLE_GROUP_LABELS[exercise.muscle_group]}
                    </span>
                  )}
                </div>
                <Link
                  href={`/exercises/${exerciseId}`}
                  className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                >
                  Графіки прогресу →
                </Link>
              </div>

              <div className="divide-y divide-slate-800/70">
                {exSets.map((s) => {
                  const isPrSet =
                    s.id === pr.maxWeightSetId ||
                    s.id === pr.maxEstimated1RMSetId;
                  return (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-xs font-semibold text-slate-300">
                          {s.position}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs ${
                            s.kind === 'warmup'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-indigo-500/15 text-indigo-300'
                          }`}
                        >
                          {SET_KIND_LABELS[s.kind]}
                        </span>
                        <span className="font-semibold text-white">
                          {s.weight} кг × {s.reps} повт.
                        </span>
                        {isPrSet && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300">
                            <Award className="h-3.5 w-3.5" /> PR
                          </span>
                        )}
                        {s.note && (
                          <span className="text-xs italic text-slate-400">
                            «{s.note}»
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-xs text-slate-400">
                        <span>
                          1ПМ: {estimateOneRepMax(s.weight, s.reps)} кг
                        </span>
                        <span>
                          Об&apos;єм:{' '}
                          {calculateSetVolume(s.weight, s.reps, s.kind)} кг
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
