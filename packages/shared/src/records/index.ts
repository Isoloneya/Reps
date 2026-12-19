import { calculateSetVolume, estimateOneRepMax, roundToTwo } from '../formulas/index.js';
import type { Workout, WorkoutSet } from '../schemas/index.js';

export interface PersonalRecordSummary {
  exerciseId: string;
  maxWeight: number;
  maxWeightSetId: string | null;
  maxEstimated1RM: number;
  maxEstimated1RMSetId: string | null;
  maxSetVolume: number;
  maxSetVolumeId: string | null;
  maxSessionVolume: number;
  maxSessionWorkoutId: string | null;
}

export interface ExerciseProgressPoint {
  workoutId: string;
  date: string;
  dateLabel: string;
  maxWeight: number;
  bestEstimated1RM: number;
  sessionVolume: number;
  setsCount: number;
  isWeightRecord: boolean;
  is1RMRecord: boolean;
  isVolumeRecord: boolean;
}

/**
 * Обчислення особистих рекордів (PR) для конкретної вправи за робочими виконаними підходами.
 */
export function computePersonalRecords(
  exerciseId: string,
  sets: WorkoutSet[]
): PersonalRecordSummary {
  const summary: PersonalRecordSummary = {
    exerciseId,
    maxWeight: 0,
    maxWeightSetId: null,
    maxEstimated1RM: 0,
    maxEstimated1RMSetId: null,
    maxSetVolume: 0,
    maxSetVolumeId: null,
    maxSessionVolume: 0,
    maxSessionWorkoutId: null,
  };

  const sessionVolumes = new Map<string, number>();

  for (const set of sets) {
    if (
      set.exercise_id !== exerciseId ||
      set.deleted_at ||
      !set.is_completed ||
      set.kind !== 'working'
    ) {
      continue;
    }

    const e1rm = estimateOneRepMax(set.weight, set.reps);
    const vol = calculateSetVolume(set.weight, set.reps, set.kind);

    if (set.weight > summary.maxWeight) {
      summary.maxWeight = set.weight;
      summary.maxWeightSetId = set.id;
    }
    if (e1rm > summary.maxEstimated1RM) {
      summary.maxEstimated1RM = e1rm;
      summary.maxEstimated1RMSetId = set.id;
    }
    if (vol > summary.maxSetVolume) {
      summary.maxSetVolume = vol;
      summary.maxSetVolumeId = set.id;
    }

    sessionVolumes.set(
      set.workout_id,
      roundToTwo((sessionVolumes.get(set.workout_id) ?? 0) + vol)
    );
  }

  for (const [workoutId, totalVol] of sessionVolumes.entries()) {
    if (totalVol > summary.maxSessionVolume) {
      summary.maxSessionVolume = totalVol;
      summary.maxSessionWorkoutId = workoutId;
    }
  }

  return summary;
}

/**
 * Побудова часового ряду прогресу за вправою з позначками встановлення нових рекордів (AC-03).
 */
export function buildExerciseProgressSeries(
  exerciseId: string,
  workouts: Workout[],
  sets: WorkoutSet[]
): ExerciseProgressPoint[] {
  const workoutMap = new Map<string, Workout>();
  for (const w of workouts) {
    if (!w.deleted_at && w.finished_at !== null) {
      workoutMap.set(w.id, w);
    }
  }

  const grouped = new Map<string, WorkoutSet[]>();
  for (const set of sets) {
    if (
      set.exercise_id !== exerciseId ||
      set.deleted_at ||
      !set.is_completed ||
      set.kind !== 'working'
    ) {
      continue;
    }
    if (!workoutMap.has(set.workout_id)) continue;
    const arr = grouped.get(set.workout_id) ?? [];
    arr.push(set);
    grouped.set(set.workout_id, arr);
  }

  const sortedWorkouts = Array.from(grouped.keys())
    .map((id) => workoutMap.get(id)!)
    .sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));

  let runningMaxWeight = 0;
  let runningMax1RM = 0;
  let runningMaxVolume = 0;

  const series: ExerciseProgressPoint[] = [];

  for (const workout of sortedWorkouts) {
    const wSets = grouped.get(workout.id) ?? [];
    let maxWeight = 0;
    let best1RM = 0;
    let sessionVolume = 0;

    for (const s of wSets) {
      if (s.weight > maxWeight) maxWeight = s.weight;
      const e1rm = estimateOneRepMax(s.weight, s.reps);
      if (e1rm > best1RM) best1RM = e1rm;
      sessionVolume = roundToTwo(
        sessionVolume + calculateSetVolume(s.weight, s.reps, s.kind)
      );
    }

    const isWeightRecord = maxWeight > runningMaxWeight && maxWeight > 0;
    const is1RMRecord = best1RM > runningMax1RM && best1RM > 0;
    const isVolumeRecord = sessionVolume > runningMaxVolume && sessionVolume > 0;

    if (isWeightRecord) runningMaxWeight = maxWeight;
    if (is1RMRecord) runningMax1RM = best1RM;
    if (isVolumeRecord) runningMaxVolume = sessionVolume;

    const iso = workout.started_at.slice(0, 10);
    const [, month, day] = iso.split('-');

    series.push({
      workoutId: workout.id,
      date: iso,
      dateLabel: `${day}.${month}`,
      maxWeight,
      bestEstimated1RM: best1RM,
      sessionVolume,
      setsCount: wSets.length,
      isWeightRecord,
      is1RMRecord,
      isVolumeRecord,
    });
  }

  return series;
}

/**
 * Повертає підходи попереднього завершеного тренування для конкретної вправи
 * (AC-01 п.4 та AC-03: підстановка й підказка значень минулого разу).
 */
export function getPreviousExerciseSets(
  exerciseId: string,
  workouts: Workout[],
  sets: WorkoutSet[],
  excludeWorkoutId?: string
): WorkoutSet[] {
  const completedWorkouts = workouts
    .filter(
      (w) =>
        !w.deleted_at &&
        w.finished_at !== null &&
        w.id !== excludeWorkoutId
    )
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));

  for (const workout of completedWorkouts) {
    const matching = sets
      .filter(
        (s) =>
          s.workout_id === workout.id &&
          s.exercise_id === exerciseId &&
          !s.deleted_at &&
          s.is_completed
      )
      .sort((a, b) => a.position - b.position);

    if (matching.length > 0) {
      return matching;
    }
  }

  return [];
}

/**
 * AC-02 & AC-13: Вирішення конфліктів за правилом Last-Write-Wins (перемагає пізніший updated_at).
 */
export function resolveLastWriteWins<T extends { updated_at: string }>(
  localRecord: T,
  remoteRecord: T
): { winner: 'local' | 'remote'; record: T } {
  const localTs = Date.parse(localRecord.updated_at);
  const remoteTs = Date.parse(remoteRecord.updated_at);

  if (remoteTs > localTs) {
    return { winner: 'remote', record: remoteRecord };
  }
  return { winner: 'local', record: localRecord };
}
