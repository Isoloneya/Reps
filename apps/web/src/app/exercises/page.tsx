'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  computePersonalRecords,
  exerciseInputSchema,
  MUSCLE_GROUP_LABELS,
  muscleGroupValues,
  type MuscleGroup,
  type WeightUnit,
} from '@reps/shared';
import { Award, ChevronRight, Plus } from 'lucide-react';
import {
  createCustomExercise,
  fetchDashboardSnapshot,
  type DashboardSnapshot,
} from '@/lib/repository';

export default function ExercisesCatalogPage() {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [filterGroup, setFilterGroup] = useState<MuscleGroup | 'all'>('all');

  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('chest');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const data = await fetchDashboardSnapshot();
    setSnapshot(data);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = exerciseInputSchema.safeParse({
      name,
      muscle_group: muscleGroup,
      weight_unit: weightUnit,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Некоректна назва вправи');
      return;
    }

    try {
      await createCustomExercise(parsed.data);
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка збереження');
    }
  }

  if (!snapshot) {
    return (
      <div className="py-16 text-center text-slate-400">
        Завантаження каталогу вправ...
      </div>
    );
  }

  const filtered = snapshot.exercises.filter((ex) =>
    filterGroup === 'all' ? true : ex.muscle_group === filterGroup
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          Каталог вправ
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Загальний каталог базових вправ та ваші власні рухи з особистими рекордами
        </p>
      </div>

      {/* Create custom exercise form (AC-03 & AC-05) */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-300">
          Додати власну вправу
        </h2>
        {error && (
          <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Назва вправи (2–60 символів)"
            className="sm:col-span-5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}
            className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            {muscleGroupValues.map((mg) => (
              <option key={mg} value={mg}>
                {MUSCLE_GROUP_LABELS[mg]}
              </option>
            ))}
          </select>
          <select
            value={weightUnit}
            onChange={(e) => setWeightUnit(e.target.value as WeightUnit)}
            className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="kg">Кілограми (kg)</option>
            <option value="lbs">Фунти (lbs)</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" /> Створити
          </button>
        </div>
      </form>

      {/* Muscle group filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilterGroup('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            filterGroup === 'all'
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
          }`}
        >
          Усі групи ({snapshot.exercises.length})
        </button>
        {muscleGroupValues.map((mg) => (
          <button
            key={mg}
            type="button"
            onClick={() => setFilterGroup(mg)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              filterGroup === mg
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            {MUSCLE_GROUP_LABELS[mg]}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ex) => {
          const pr = computePersonalRecords(ex.id, snapshot.workoutSets);
          return (
            <Link
              key={ex.id}
              href={`/exercises/${ex.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-indigo-500/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                    {MUSCLE_GROUP_LABELS[ex.muscle_group]}
                  </span>
                  {ex.is_custom && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Власна
                    </span>
                  )}
                </div>
                <h3 className="mt-2.5 text-base font-bold text-white group-hover:text-indigo-300">
                  {ex.name}
                </h3>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                {pr.maxWeight > 0 ? (
                  <span className="flex items-center gap-1 font-medium text-amber-300">
                    <Award className="h-3.5 w-3.5" /> Рекорд: {pr.maxWeight}{' '}
                    {ex.weight_unit} (1ПМ: {pr.maxEstimated1RM})
                  </span>
                ) : (
                  <span className="text-slate-500">Ще немає записів</span>
                )}
                <ChevronRight className="h-4 w-4 text-slate-500 group-hover:text-indigo-400" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
