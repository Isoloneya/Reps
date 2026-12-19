import type { SetKind, Workout, WorkoutSet } from '../schemas/index.js';

/**
 * Розрахунок орієнтовного одноповторного максимуму (1RM) за формулою Epley:
 * 1RM = weight * (1 + reps / 30), для reps === 1 повертає точну вагу.
 */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) {
    return 0;
  }
  if (reps === 1) {
    return roundToTwo(weight);
  }
  return roundToTwo(weight * (1 + reps / 30));
}

/**
 * Тоннаж (об'єм) одного підходу: вага * повторення.
 * За замовчуванням розминочні підходи не враховуються у робочий об'єм.
 */
export function calculateSetVolume(
  weight: number,
  reps: number,
  kind: SetKind = 'working',
  includeWarmup = false
): number {
  if (weight <= 0 || reps <= 0) {
    return 0;
  }
  if (kind === 'warmup' && !includeWarmup) {
    return 0;
  }
  return roundToTwo(weight * reps);
}

/**
 * Сумарний робочий об'єм списку підходів (ігнорує видалені та невиконані підходи).
 */
export function calculateWorkoutVolume(
  sets: Array<
    Pick<WorkoutSet, 'weight' | 'reps' | 'kind'> & {
      is_completed?: boolean;
      deleted_at?: string | null;
    }
  >,
  includeWarmup = false
): number {
  let total = 0;
  for (const set of sets) {
    if (set.deleted_at) continue;
    if (set.is_completed === false) continue;
    total += calculateSetVolume(set.weight, set.reps, set.kind, includeWarmup);
  }
  return roundToTwo(total);
}

export interface WeeklyVolumePoint {
  weekStart: string;
  weekLabel: string;
  workoutsCount: number;
  totalVolume: number;
  totalSets: number;
}

/**
 * Агрегація об'єму навантаження за ISO-тижнями (понеділок — неділя) для сторінки /stats.
 */
export function aggregateWeeklyVolume(
  workouts: Workout[],
  sets: WorkoutSet[]
): WeeklyVolumePoint[] {
  const activeWorkouts = workouts.filter(
    (w) => !w.deleted_at && w.finished_at !== null
  );
  const setsByWorkout = new Map<string, WorkoutSet[]>();
  for (const set of sets) {
    if (set.deleted_at || !set.is_completed) continue;
    const list = setsByWorkout.get(set.workout_id) ?? [];
    list.push(set);
    setsByWorkout.set(set.workout_id, list);
  }

  const buckets = new Map<string, WeeklyVolumePoint>();

  for (const workout of activeWorkouts) {
    const weekStart = getIsoWeekMonday(new Date(workout.started_at));
    const workoutSets = setsByWorkout.get(workout.id) ?? [];
    const workingSets = workoutSets.filter((s) => s.kind === 'working');
    const volume = calculateWorkoutVolume(workingSets);

    const existing = buckets.get(weekStart) ?? {
      weekStart,
      weekLabel: formatShortDate(weekStart),
      workoutsCount: 0,
      totalVolume: 0,
      totalSets: 0,
    };

    existing.workoutsCount += 1;
    existing.totalVolume = roundToTwo(existing.totalVolume + volume);
    existing.totalSets += workingSets.length;
    buckets.set(weekStart, existing);
  }

  return Array.from(buckets.values()).sort((a, b) =>
    a.weekStart.localeCompare(b.weekStart)
  );
}

function getIsoWeekMonday(date: Date): string {
  const utc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() - day + 1);
  return utc.toISOString().slice(0, 10);
}

function formatShortDate(isoDate: string): string {
  const [, month, day] = isoDate.split('-');
  return `${day}.${month}`;
}

export function roundToTwo(num: number): number {
  return Math.round(num * 100) / 100;
}
