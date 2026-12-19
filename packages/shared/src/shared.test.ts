import { describe, expect, it } from 'vitest';
import {
  aggregateWeeklyVolume,
  buildExerciseProgressSeries,
  calculateSetVolume,
  calculateWorkoutVolume,
  computePersonalRecords,
  estimateOneRepMax,
  exerciseInputSchema,
  getPreviousExerciseSets,
  repsSchema,
  resolveLastWriteWins,
  templateInputSchema,
  weightSchema,
  workoutSchema,
  workoutSetInputSchema,
  type Workout,
  type WorkoutSet,
} from './index.js';

describe('@reps/shared Zod validation schemas (AC-05)', () => {
  it('validates weight range [0..1000] and 0.25 step', () => {
    expect(weightSchema.safeParse(0).success).toBe(true);
    expect(weightSchema.safeParse(82.5).success).toBe(true);
    expect(weightSchema.safeParse(100.25).success).toBe(true);
    expect(weightSchema.safeParse(1000).success).toBe(true);

    expect(weightSchema.safeParse(-2.5).success).toBe(false);
    expect(weightSchema.safeParse(1000.25).success).toBe(false);
    expect(weightSchema.safeParse(82.3).success).toBe(false);
  });

  it('validates integer reps in [1..100]', () => {
    expect(repsSchema.safeParse(1).success).toBe(true);
    expect(repsSchema.safeParse(12).success).toBe(true);
    expect(repsSchema.safeParse(100).success).toBe(true);

    expect(repsSchema.safeParse(0).success).toBe(false);
    expect(repsSchema.safeParse(101).success).toBe(false);
    expect(repsSchema.safeParse(8.5).success).toBe(false);
  });

  it('validates exercise and template names [2..60]', () => {
    expect(
      exerciseInputSchema.safeParse({
        name: 'А',
        muscle_group: 'chest',
        weight_unit: 'kg',
      }).success
    ).toBe(false);

    expect(
      exerciseInputSchema.safeParse({
        name: 'Жим лежачи',
        muscle_group: 'chest',
        weight_unit: 'kg',
      }).success
    ).toBe(true);

    expect(
      templateInputSchema.safeParse({
        name: 'День А',
        exercises: [],
      }).success
    ).toBe(false);
  });

  it('enforces finished_at >= started_at on workouts (AC-04)', () => {
    const valid = workoutSchema.safeParse({
      id: '22222222-2222-4222-8222-222222222201',
      user_id: '33333333-3333-4333-8333-333333333301',
      template_id: null,
      title: 'Верх тіла',
      started_at: '2026-12-01T10:00:00.000Z',
      finished_at: '2026-12-01T11:15:00.000Z',
      updated_at: '2026-12-01T11:15:00.000Z',
      deleted_at: null,
    });
    expect(valid.success).toBe(true);

    const invalid = workoutSchema.safeParse({
      id: '22222222-2222-4222-8222-222222222201',
      user_id: '33333333-3333-4333-8333-333333333301',
      template_id: null,
      title: 'Верх тіла',
      started_at: '2026-12-01T10:00:00.000Z',
      finished_at: '2026-12-01T09:45:00.000Z',
      updated_at: '2026-12-01T11:15:00.000Z',
      deleted_at: null,
    });
    expect(invalid.success).toBe(false);
  });

  it('validates workout set input form', () => {
    const parsed = workoutSetInputSchema.safeParse({
      weight: 92.5,
      reps: 8,
      kind: 'working',
      note: 'Технічно чисто',
      is_completed: true,
    });
    expect(parsed.success).toBe(true);
  });
});

describe('@reps/shared formulas (1RM & volume)', () => {
  it('calculates Epley 1RM accurately', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(100, 10)).toBe(133.33);
    expect(estimateOneRepMax(80, 5)).toBe(93.33);
    expect(estimateOneRepMax(0, 10)).toBe(0);
  });

  it('calculates working volume while excluding warmups and deleted sets', () => {
    expect(calculateSetVolume(80, 8, 'working')).toBe(640);
    expect(calculateSetVolume(50, 10, 'warmup')).toBe(0);

    const total = calculateWorkoutVolume([
      { weight: 50, reps: 10, kind: 'warmup', is_completed: true, deleted_at: null },
      { weight: 80, reps: 8, kind: 'working', is_completed: true, deleted_at: null },
      { weight: 85, reps: 6, kind: 'working', is_completed: true, deleted_at: null },
      { weight: 90, reps: 5, kind: 'working', is_completed: false, deleted_at: null },
      {
        weight: 95,
        reps: 5,
        kind: 'working',
        is_completed: true,
        deleted_at: '2026-12-02T10:00:00.000Z',
      },
    ]);

    expect(total).toBe(640 + 510);
  });
});

describe('@reps/shared personal records, history lookup, and LWW conflict resolution', () => {
  const exerciseId = '11111111-1111-4111-8111-111111111101';
  const userId = '33333333-3333-4333-8333-333333333301';

  const workouts: Workout[] = [
    {
      id: '22222222-2222-4222-8222-222222222201',
      user_id: userId,
      template_id: null,
      title: 'Тренування 1',
      started_at: '2026-12-01T10:00:00.000Z',
      finished_at: '2026-12-01T11:00:00.000Z',
      updated_at: '2026-12-01T11:00:00.000Z',
      deleted_at: null,
    },
    {
      id: '22222222-2222-4222-8222-222222222202',
      user_id: userId,
      template_id: null,
      title: 'Тренування 2',
      started_at: '2026-12-08T10:00:00.000Z',
      finished_at: '2026-12-08T11:00:00.000Z',
      updated_at: '2026-12-08T11:00:00.000Z',
      deleted_at: null,
    },
  ];

  const sets: WorkoutSet[] = [
    {
      id: '44444444-4444-4444-8444-444444444401',
      workout_id: workouts[0].id,
      exercise_id: exerciseId,
      position: 1,
      weight: 80,
      reps: 8,
      kind: 'working',
      note: null,
      is_completed: true,
      updated_at: '2026-12-01T10:15:00.000Z',
      deleted_at: null,
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      workout_id: workouts[1].id,
      exercise_id: exerciseId,
      position: 1,
      weight: 85,
      reps: 8,
      kind: 'working',
      note: 'Новий рекорд',
      is_completed: true,
      updated_at: '2026-12-08T10:15:00.000Z',
      deleted_at: null,
    },
  ];

  it('computes personal records and flags PR milestones on series', () => {
    const pr = computePersonalRecords(exerciseId, sets);
    expect(pr.maxWeight).toBe(85);
    expect(pr.maxSetVolume).toBe(680);
    expect(pr.maxEstimated1RM).toBe(estimateOneRepMax(85, 8));

    const series = buildExerciseProgressSeries(exerciseId, workouts, sets);
    expect(series).toHaveLength(2);
    expect(series[0].isWeightRecord).toBe(true);
    expect(series[1].isWeightRecord).toBe(true);
    expect(series[1].maxWeight).toBe(85);
  });

  it('aggregates weekly volume across ISO weeks', () => {
    const weekly = aggregateWeeklyVolume(workouts, sets);
    expect(weekly).toHaveLength(2);
    expect(weekly[0].totalVolume).toBe(640);
    expect(weekly[1].totalVolume).toBe(680);
  });

  it('retrieves previous completed exercise sets for auto-fill', () => {
    const prev = getPreviousExerciseSets(exerciseId, workouts, sets);
    expect(prev).toHaveLength(1);
    expect(prev[0].weight).toBe(85);
  });

  it('resolves sync conflicts using Last-Write-Wins (updated_at)', () => {
    const local = { id: '1', weight: 90, updated_at: '2026-12-10T10:00:00.000Z' };
    const remote = { id: '1', weight: 92.5, updated_at: '2026-12-10T10:05:00.000Z' };

    const result = resolveLastWriteWins(local, remote);
    expect(result.winner).toBe('remote');
    expect(result.record.weight).toBe(92.5);
  });
});
