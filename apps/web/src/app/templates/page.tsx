'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  MUSCLE_GROUP_LABELS,
  templateInputSchema,
} from '@reps/shared';
import { Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import {
  createWorkoutTemplate,
  fetchDashboardSnapshot,
  softDeleteTemplate,
  updateWorkoutTemplate,
  type DashboardSnapshot,
} from '@/lib/repository';

export default function TemplatesPage() {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(
    null
  );
  const [name, setName] = useState('');
  const [items, setItems] = useState<
    Array<{ exercise_id: string; target_sets: number }>
  >([]);
  const [selectedExercise, setSelectedExercise] = useState('');
  const [targetSets, setTargetSets] = useState(3);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const data = await fetchDashboardSnapshot();
    setSnapshot(data);
    if (data.exercises.length > 0 && !selectedExercise) {
      setSelectedExercise(data.exercises[0].id);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (!snapshot) {
    return (
      <div className="py-16 text-center text-slate-400">
        Завантаження шаблонів...
      </div>
    );
  }

  const exerciseMap = new Map(snapshot.exercises.map((e) => [e.id, e]));

  function handleAddExerciseToDraft() {
    if (!selectedExercise) return;
    if (items.some((i) => i.exercise_id === selectedExercise)) return;
    setItems((prev) => [
      ...prev,
      {
        exercise_id: selectedExercise,
        target_sets: Math.min(20, Math.max(1, targetSets)),
      },
    ]);
  }

  function startEditTemplate(
    tpl: DashboardSnapshot['templates'][number]
  ): void {
    setEditingTemplateId(tpl.id);
    setName(tpl.name);
    setItems(
      tpl.items.map((item) => ({
        exercise_id: item.exercise_id,
        target_sets: item.target_sets,
      }))
    );
    setError(null);
  }

  function cancelEditTemplate(): void {
    setEditingTemplateId(null);
    setName('');
    setItems([]);
    setError(null);
  }

  async function handleSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = {
      name,
      exercises: items.map((item, idx) => ({
        exercise_id: item.exercise_id,
        position: idx + 1,
        target_sets: item.target_sets,
      })),
    };

    const parsed = templateInputSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Перевірте поля шаблону');
      return;
    }

    try {
      if (editingTemplateId) {
        await updateWorkoutTemplate(editingTemplateId, parsed.data);
      } else {
        await createWorkoutTemplate(parsed.data);
      }
      cancelEditTemplate();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка збереження');
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Видалити шаблон тренування?')) return;
    await softDeleteTemplate(id);
    if (editingTemplateId === id) {
      cancelEditTemplate();
    }
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          Шаблони тренувань
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Створіть або відредагуйте тренувальні програми для старту із підстановкою попередніх робочих ваг
        </p>
      </div>

      <form
        onSubmit={handleSaveTemplate}
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-300">
            {editingTemplateId
              ? 'Редагування шаблону'
              : 'Новий шаблон тренування'}
          </h2>
          {editingTemplateId && (
            <button
              type="button"
              onClick={cancelEditTemplate}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" /> Скасувати
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Назва шаблону (2–60 символів)
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Назва шаблону"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Вправа з каталогу
            </label>
            <select
              value={selectedExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {snapshot.exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({MUSCLE_GROUP_LABELS[ex.muscle_group]})
                </option>
              ))}
            </select>
          </div>

          <div className="w-32">
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Цільові підходи
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={targetSets}
              onChange={(e) => setTargetSets(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleAddExerciseToDraft}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2.5 text-sm font-medium text-indigo-200 hover:bg-indigo-600 hover:text-white"
          >
            <Plus className="h-4 w-4" /> Додати вправу
          </button>
        </div>

        {items.length > 0 && (
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            {items.map((item, idx) => {
              const ex = exerciseMap.get(item.exercise_id);
              return (
                <div
                  key={item.exercise_id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-slate-200">
                    {idx + 1}. <strong>{ex?.name}</strong> — {item.target_sets}{' '}
                    підходи
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.filter((i) => i.exercise_id !== item.exercise_id)
                      )
                    }
                    className="text-xs text-rose-400 hover:text-rose-300"
                  >
                    Прибрати
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          {editingTemplateId ? 'Оновити шаблон' : 'Зберегти шаблон'}
        </button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {snapshot.templates.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-white">{tpl.name}</h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditTemplate(tpl)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    title="Редагувати шаблон"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(tpl.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/40 hover:text-rose-300"
                    title="Видалити шаблон"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                {tpl.items.map((item, idx) => {
                  const ex = exerciseMap.get(item.exercise_id);
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between rounded-lg bg-slate-950/60 px-3 py-2"
                    >
                      <span>
                        {idx + 1}. {ex?.name ?? 'Вправа'}
                      </span>
                      <span className="text-xs font-medium text-indigo-300">
                        {item.target_sets} підх.
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800">
              <Link
                href={`/workouts/active?template=${tpl.id}`}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                <Play className="h-4 w-4" /> Почати тренування за шаблоном
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
