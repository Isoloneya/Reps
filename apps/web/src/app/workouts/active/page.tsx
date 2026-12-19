'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  getPreviousExerciseSets,
  MUSCLE_GROUP_LABELS,
  repsSchema,
  SET_KIND_LABELS,
  weightSchema,
  type SetKind,
} from '@reps/shared';
import { Check, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { RestTimerBadge } from '@/components/RestTimerBadge';
import {
  fetchDashboardSnapshot,
  saveCompletedWorkout,
  type DashboardSnapshot,
} from '@/lib/repository';

interface DraftSetRow {
  localId: string;
  weightInput: string;
  repsInput: string;
  kind: SetKind;
  note: string;
  isCompleted: boolean;
  prevHint: string | null;
}

interface DraftExerciseBlock {
  exerciseId: string;
  sets: DraftSetRow[];
}

function validateRow(weightStr: string, repsStr: string): string | null {
  const wNum = Number(weightStr.replace(',', '.'));
  const rNum = Number(repsStr);

  if (weightStr.trim() === '' || Number.isNaN(wNum)) {
    return 'Вкажіть вагу';
  }
  const wRes = weightSchema.safeParse(wNum);
  if (!wRes.success) {
    return wRes.error.issues[0]?.message ?? 'Некоректна вага';
  }

  if (repsStr.trim() === '' || Number.isNaN(rNum)) {
    return 'Вкажіть повторення';
  }
  const rRes = repsSchema.safeParse(rNum);
  if (!rRes.success) {
    return rRes.error.issues[0]?.message ?? 'Некоректні повторення';
  }

  return null;
}

function ActiveWorkoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateParam = searchParams.get('template');

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [title, setTitle] = useState('Силове тренування');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    null
  );
  const [startedAt] = useState(() => new Date().toISOString());
  const [blocks, setBlocks] = useState<DraftExerciseBlock[]>([]);
  const [selectedAddExercise, setSelectedAddExercise] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Rest timer state (AC-01 item 6)
  const [timerSeconds, setTimerSeconds] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    fetchDashboardSnapshot().then((data) => {
      setSnapshot(data);
      if (data.exercises.length > 0) {
        setSelectedAddExercise(data.exercises[0].id);
      }

      const tpl =
        data.templates.find((t) => t.id === templateParam) ??
        data.templates[0];

      if (tpl) {
        setSelectedTemplateId(tpl.id);
        setTitle(tpl.name);
        setBlocks(
          tpl.items.map((item) =>
            buildBlockWithHistory(item.exercise_id, item.target_sets, data)
          )
        );
      }
    });
  }, [templateParam]);

  function buildBlockWithHistory(
    exerciseId: string,
    targetSets: number,
    data: DashboardSnapshot
  ): DraftExerciseBlock {
    const prevSets = getPreviousExerciseSets(
      exerciseId,
      data.workouts,
      data.workoutSets
    );

    const rows: DraftSetRow[] = [];
    for (let i = 0; i < targetSets; i++) {
      const prev = prevSets[i] ?? prevSets[prevSets.length - 1];
      rows.push({
        localId: `${exerciseId}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        weightInput: prev ? String(prev.weight) : '60',
        repsInput: prev ? String(prev.reps) : '8',
        kind: prev ? prev.kind : 'working',
        note: '',
        isCompleted: i === 0,
        prevHint: prev ? `${prev.weight} кг × ${prev.reps}` : null,
      });
    }

    return { exerciseId, sets: rows };
  }

  if (!snapshot) {
    return (
      <div className="py-16 text-center text-slate-400">
        Підготовка активного тренування...
      </div>
    );
  }

  const exerciseMap = new Map(snapshot.exercises.map((e) => [e.id, e]));

  function updateSetRow(
    exerciseId: string,
    localId: string,
    updater: (row: DraftSetRow) => DraftSetRow
  ) {
    setBlocks((prev) =>
      prev.map((block) =>
        block.exerciseId !== exerciseId
          ? block
          : {
              ...block,
              sets: block.sets.map((s) =>
                s.localId === localId ? updater(s) : s
              ),
            }
      )
    );
  }

  function addSetRow(exerciseId: string) {
    setBlocks((prev) =>
      prev.map((block) => {
        if (block.exerciseId !== exerciseId) return block;
        const last = block.sets[block.sets.length - 1];
        return {
          ...block,
          sets: [
            ...block.sets,
            {
              localId: `${exerciseId}-${Date.now()}`,
              weightInput: last?.weightInput ?? '60',
              repsInput: last?.repsInput ?? '8',
              kind: 'working',
              note: '',
              isCompleted: false,
              prevHint: last?.prevHint ?? null,
            },
          ],
        };
      })
    );
  }

  function removeSetRow(exerciseId: string, localId: string) {
    setBlocks((prev) =>
      prev.map((block) =>
        block.exerciseId !== exerciseId
          ? block
          : {
              ...block,
              sets: block.sets.filter((s) => s.localId !== localId),
            }
      )
    );
  }

  function handleAddExerciseBlock() {
    if (!selectedAddExercise || !snapshot) return;
    if (blocks.some((b) => b.exerciseId === selectedAddExercise)) return;
    setBlocks((prev) => [
      ...prev,
      buildBlockWithHistory(selectedAddExercise, 3, snapshot),
    ]);
  }

  async function handleFinishWorkout() {
    setFormError(null);
    const completedSets: Array<{
      exercise_id: string;
      position: number;
      weight: number;
      reps: number;
      kind: 'working' | 'warmup';
      note: string | null;
    }> = [];

    for (const block of blocks) {
      let pos = 1;
      for (const row of block.sets) {
        if (!row.isCompleted) continue;
        const err = validateRow(row.weightInput, row.repsInput);
        if (err) {
          setFormError(`Виправте помилки в підходах перед збереженням: ${err}`);
          return;
        }
        completedSets.push({
          exercise_id: block.exerciseId,
          position: pos++,
          weight: Number(row.weightInput.replace(',', '.')),
          reps: Number(row.repsInput),
          kind: row.kind,
          note: row.note.trim() ? row.note.trim() : null,
        });
      }
    }

    if (completedSets.length === 0) {
      setFormError('Відмітьте хоча б один виконаний підхід для збереження.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveCompletedWorkout({
        title: title.trim() || 'Силове тренування',
        templateId: selectedTemplateId,
        startedAt,
        sets: completedSets,
      });
      router.push(`/workouts/${saved.id}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Помилка збереження тренування'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex-1 min-w-[240px]">
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            ● Активне тренування
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full bg-transparent text-2xl font-bold text-white focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleFinishWorkout}
          disabled={saving}
          className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {saving ? 'Збереження...' : 'Завершити тренування'}
        </button>
      </div>

      <RestTimerBadge
        secondsRemaining={timerSeconds}
        isRunning={timerRunning}
        onStart={(sec) => {
          setTimerSeconds(sec);
          setTimerRunning(true);
        }}
        onToggle={() => setTimerRunning((r) => !r)}
        onReset={() => {
          setTimerRunning(false);
          setTimerSeconds(90);
        }}
      />

      {formError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {formError}
        </div>
      )}

      <div className="space-y-5">
        {blocks.map((block) => {
          const exercise = exerciseMap.get(block.exerciseId);
          return (
            <div
              key={block.exerciseId}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {exercise?.name ?? 'Вправа'}
                  </h2>
                  {exercise && (
                    <span className="text-xs text-indigo-300">
                      {MUSCLE_GROUP_LABELS[exercise.muscle_group]} • Одиниця:{' '}
                      {exercise.weight_unit}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => addSetRow(block.exerciseId)}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Додати підхід
                </button>
              </div>

              <div className="space-y-2.5">
                {block.sets.map((row, index) => {
                  const rowError = validateRow(row.weightInput, row.repsInput);
                  return (
                    <div
                      key={row.localId}
                      className={`rounded-xl border p-3 transition ${
                        rowError
                          ? 'border-rose-500/70 bg-rose-950/25'
                          : row.isCompleted
                          ? 'border-emerald-500/40 bg-emerald-950/20'
                          : 'border-slate-800 bg-slate-950/60'
                      }`}
                    >
                      <div className="grid grid-cols-12 items-center gap-2 sm:gap-3">
                        <div className="col-span-2 sm:col-span-1">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-200">
                            #{index + 1}
                          </span>
                        </div>

                        <div className="col-span-4 sm:col-span-2">
                          <select
                            value={row.kind}
                            onChange={(e) =>
                              updateSetRow(
                                block.exerciseId,
                                row.localId,
                                (r) => ({
                                  ...r,
                                  kind: e.target.value as SetKind,
                                })
                              )
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                          >
                            <option value="working">
                              {SET_KIND_LABELS.working}
                            </option>
                            <option value="warmup">
                              {SET_KIND_LABELS.warmup}
                            </option>
                          </select>
                        </div>

                        <div className="col-span-6 sm:col-span-2">
                          <div className="text-[11px] text-slate-400">
                            Минулого разу:{' '}
                            <span className="font-medium text-slate-300">
                              {row.prevHint ?? '—'}
                            </span>
                          </div>
                        </div>

                        {/* Large input fields (AC-03 & AC-05) */}
                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="number"
                            step="0.25"
                            value={row.weightInput}
                            onChange={(e) =>
                              updateSetRow(
                                block.exerciseId,
                                row.localId,
                                (r) => ({
                                  ...r,
                                  weightInput: e.target.value,
                                  isCompleted:
                                    validateRow(e.target.value, r.repsInput) !==
                                    null
                                      ? false
                                      : r.isCompleted,
                                })
                              )
                            }
                            aria-label="Вага"
                            placeholder="Вага (кг)"
                            className={`w-full rounded-lg border px-3 py-2 text-center text-base font-semibold text-white focus:outline-none ${
                              rowError
                                ? 'border-rose-500 bg-rose-950/40'
                                : 'border-slate-700 bg-slate-900 focus:border-indigo-500'
                            }`}
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="number"
                            step="1"
                            value={row.repsInput}
                            onChange={(e) =>
                              updateSetRow(
                                block.exerciseId,
                                row.localId,
                                (r) => ({
                                  ...r,
                                  repsInput: e.target.value,
                                  isCompleted:
                                    validateRow(
                                      r.weightInput,
                                      e.target.value
                                    ) !== null
                                      ? false
                                      : r.isCompleted,
                                })
                              )
                            }
                            aria-label="Повторення"
                            placeholder="Повт."
                            className={`w-full rounded-lg border px-3 py-2 text-center text-base font-semibold text-white focus:outline-none ${
                              rowError
                                ? 'border-rose-500 bg-rose-950/40'
                                : 'border-slate-700 bg-slate-900 focus:border-indigo-500'
                            }`}
                          />
                        </div>

                        <div className="col-span-12 sm:col-span-2">
                          <input
                            type="text"
                            value={row.note}
                            onChange={(e) =>
                              updateSetRow(
                                block.exerciseId,
                                row.localId,
                                (r) => ({ ...r, note: e.target.value })
                              )
                            }
                            placeholder="Нотатка..."
                            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>

                        {/* AC-05: Відмітка виконання блокується до виправлення помилки */}
                        <div className="col-span-4 sm:col-span-1 flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={rowError !== null}
                            onClick={() => {
                              const nextCompleted = !row.isCompleted;
                              updateSetRow(
                                block.exerciseId,
                                row.localId,
                                (r) => ({ ...r, isCompleted: nextCompleted })
                              );
                              if (nextCompleted) {
                                setTimerSeconds(90);
                                setTimerRunning(true);
                              }
                            }}
                            title={
                              rowError ?? 'Відмітити виконання підходу'
                            }
                            className={`flex h-10 w-10 items-center justify-center rounded-xl font-bold transition ${
                              rowError
                                ? 'cursor-not-allowed bg-slate-800 text-slate-600'
                                : row.isCompleted
                                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30'
                                : 'border border-slate-700 bg-slate-900 text-slate-400 hover:border-emerald-400 hover:text-white'
                            }`}
                          >
                            <Check className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              removeSetRow(block.exerciseId, row.localId)
                            }
                            className="rounded-lg p-1.5 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {rowError && (
                        <div className="mt-2 text-xs font-medium text-rose-300">
                          ⚠ {rowError} (відмітка виконання заблокована)
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add another exercise */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-4">
        <select
          value={selectedAddExercise}
          onChange={(e) => setSelectedAddExercise(e.target.value)}
          className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          {snapshot.exercises.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name} ({MUSCLE_GROUP_LABELS[ex.muscle_group]})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleAddExerciseBlock}
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" /> Додати вправу до тренування
        </button>
      </div>
    </div>
  );
}

export default function ActiveWorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center text-slate-400">Завантаження...</div>
      }
    >
      <ActiveWorkoutContent />
    </Suspense>
  );
}
