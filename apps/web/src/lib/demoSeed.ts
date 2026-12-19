import {
  DEFAULT_EXERCISES,
  type Exercise,
  type Template,
  type TemplateExercise,
  type Workout,
  type WorkoutSet,
} from '@reps/shared';

export const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';

const BENCH_ID = '11111111-1111-4111-8111-111111111101';
const INCLINE_ID = '11111111-1111-4111-8111-111111111102';
const SQUAT_ID = '11111111-1111-4111-8111-111111111103';
const RDL_ID = '11111111-1111-4111-8111-111111111104';
const ROW_ID = '11111111-1111-4111-8111-111111111106';
const OHP_ID = '11111111-1111-4111-8111-111111111108';

export interface LocalStoreState {
  user: { id: string; email: string } | null;
  exercises: Exercise[];
  templates: Template[];
  templateExercises: TemplateExercise[];
  workouts: Workout[];
  workoutSets: WorkoutSet[];
}

export function createDemoSeedState(): LocalStoreState {
  const templates: Template[] = [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
      user_id: DEMO_USER_ID,
      name: 'Верх тіла — Сила',
      updated_at: '2026-11-20T10:00:00.000Z',
      deleted_at: null,
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02',
      user_id: DEMO_USER_ID,
      name: 'Низ тіла — База',
      updated_at: '2026-11-20T10:05:00.000Z',
      deleted_at: null,
    },
  ];

  const templateExercises: TemplateExercise[] = [
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01',
      template_id: templates[0].id,
      exercise_id: BENCH_ID,
      position: 1,
      target_sets: 3,
      updated_at: '2026-11-20T10:00:00.000Z',
      deleted_at: null,
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02',
      template_id: templates[0].id,
      exercise_id: ROW_ID,
      position: 2,
      target_sets: 3,
      updated_at: '2026-11-20T10:00:00.000Z',
      deleted_at: null,
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03',
      template_id: templates[0].id,
      exercise_id: OHP_ID,
      position: 3,
      target_sets: 3,
      updated_at: '2026-11-20T10:00:00.000Z',
      deleted_at: null,
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04',
      template_id: templates[1].id,
      exercise_id: SQUAT_ID,
      position: 1,
      target_sets: 3,
      updated_at: '2026-11-20T10:05:00.000Z',
      deleted_at: null,
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb05',
      template_id: templates[1].id,
      exercise_id: RDL_ID,
      position: 2,
      target_sets: 3,
      updated_at: '2026-11-20T10:05:00.000Z',
      deleted_at: null,
    },
  ];

  const workouts: Workout[] = [
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccc01',
      user_id: DEMO_USER_ID,
      template_id: templates[0].id,
      title: 'Верх тіла — Сила',
      started_at: '2026-11-24T17:00:00.000Z',
      finished_at: '2026-11-24T18:05:00.000Z',
      updated_at: '2026-11-24T18:05:00.000Z',
      deleted_at: null,
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccc02',
      user_id: DEMO_USER_ID,
      template_id: templates[1].id,
      title: 'Низ тіла — База',
      started_at: '2026-11-27T17:30:00.000Z',
      finished_at: '2026-11-27T18:35:00.000Z',
      updated_at: '2026-11-27T18:35:00.000Z',
      deleted_at: null,
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccc03',
      user_id: DEMO_USER_ID,
      template_id: templates[0].id,
      title: 'Верх тіла — Сила',
      started_at: '2026-12-01T17:10:00.000Z',
      finished_at: '2026-12-01T18:15:00.000Z',
      updated_at: '2026-12-01T18:15:00.000Z',
      deleted_at: null,
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccc04',
      user_id: DEMO_USER_ID,
      template_id: templates[1].id,
      title: 'Низ тіла — База',
      started_at: '2026-12-04T17:00:00.000Z',
      finished_at: '2026-12-04T18:10:00.000Z',
      updated_at: '2026-12-04T18:10:00.000Z',
      deleted_at: null,
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccc05',
      user_id: DEMO_USER_ID,
      template_id: templates[0].id,
      title: 'Верх тіла — Сила',
      started_at: '2026-12-09T17:00:00.000Z',
      finished_at: '2026-12-09T18:10:00.000Z',
      updated_at: '2026-12-09T18:10:00.000Z',
      deleted_at: null,
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccc06',
      user_id: DEMO_USER_ID,
      template_id: templates[0].id,
      title: 'Верх тіла — Сила',
      started_at: '2026-12-16T17:15:00.000Z',
      finished_at: '2026-12-16T18:22:00.000Z',
      updated_at: '2026-12-16T18:22:00.000Z',
      deleted_at: null,
    },
  ];

  let counter = 1;
  const makeSet = (
    workoutId: string,
    exerciseId: string,
    position: number,
    weight: number,
    reps: number,
    kind: 'working' | 'warmup' = 'working',
    note: string | null = null,
    ts = '2026-12-16T18:00:00.000Z'
  ): WorkoutSet => {
    const suffix = String(counter++).padStart(4, '0');
    return {
      id: `dddddddd-dddd-4ddd-8ddd-dddddddd${suffix}`,
      workout_id: workoutId,
      exercise_id: exerciseId,
      position,
      weight,
      reps,
      kind,
      note,
      is_completed: true,
      updated_at: ts,
      deleted_at: null,
    };
  };

  const workoutSets: WorkoutSet[] = [
    // Workout 1 (24.11)
    makeSet(workouts[0].id, BENCH_ID, 1, 50, 10, 'warmup', 'Розминка', workouts[0].updated_at),
    makeSet(workouts[0].id, BENCH_ID, 2, 80, 8, 'working', null, workouts[0].updated_at),
    makeSet(workouts[0].id, BENCH_ID, 3, 80, 8, 'working', null, workouts[0].updated_at),
    makeSet(workouts[0].id, BENCH_ID, 4, 82.5, 6, 'working', null, workouts[0].updated_at),
    makeSet(workouts[0].id, ROW_ID, 1, 70, 8, 'working', null, workouts[0].updated_at),
    makeSet(workouts[0].id, ROW_ID, 2, 70, 8, 'working', null, workouts[0].updated_at),
    makeSet(workouts[0].id, OHP_ID, 1, 47.5, 8, 'working', null, workouts[0].updated_at),
    makeSet(workouts[0].id, OHP_ID, 2, 47.5, 7, 'working', null, workouts[0].updated_at),

    // Workout 2 (27.11)
    makeSet(workouts[1].id, SQUAT_ID, 1, 60, 8, 'warmup', null, workouts[1].updated_at),
    makeSet(workouts[1].id, SQUAT_ID, 2, 105, 6, 'working', null, workouts[1].updated_at),
    makeSet(workouts[1].id, SQUAT_ID, 3, 105, 6, 'working', null, workouts[1].updated_at),
    makeSet(workouts[1].id, RDL_ID, 1, 90, 8, 'working', null, workouts[1].updated_at),
    makeSet(workouts[1].id, RDL_ID, 2, 90, 8, 'working', null, workouts[1].updated_at),

    // Workout 3 (01.12)
    makeSet(workouts[2].id, BENCH_ID, 1, 50, 10, 'warmup', null, workouts[2].updated_at),
    makeSet(workouts[2].id, BENCH_ID, 2, 82.5, 8, 'working', null, workouts[2].updated_at),
    makeSet(workouts[2].id, BENCH_ID, 3, 85, 7, 'working', 'Впевнено', workouts[2].updated_at),
    makeSet(workouts[2].id, BENCH_ID, 4, 85, 6, 'working', null, workouts[2].updated_at),
    makeSet(workouts[2].id, ROW_ID, 1, 72.5, 8, 'working', null, workouts[2].updated_at),
    makeSet(workouts[2].id, ROW_ID, 2, 72.5, 8, 'working', null, workouts[2].updated_at),
    makeSet(workouts[2].id, OHP_ID, 1, 50, 7, 'working', null, workouts[2].updated_at),
    makeSet(workouts[2].id, OHP_ID, 2, 50, 6, 'working', null, workouts[2].updated_at),

    // Workout 4 (04.12)
    makeSet(workouts[3].id, SQUAT_ID, 1, 110, 6, 'working', 'PR!', workouts[3].updated_at),
    makeSet(workouts[3].id, SQUAT_ID, 2, 110, 6, 'working', null, workouts[3].updated_at),
    makeSet(workouts[3].id, SQUAT_ID, 3, 112.5, 5, 'working', null, workouts[3].updated_at),
    makeSet(workouts[3].id, RDL_ID, 1, 95, 8, 'working', null, workouts[3].updated_at),
    makeSet(workouts[3].id, RDL_ID, 2, 95, 8, 'working', null, workouts[3].updated_at),

    // Workout 5 (09.12)
    makeSet(workouts[4].id, BENCH_ID, 1, 55, 8, 'warmup', null, workouts[4].updated_at),
    makeSet(workouts[4].id, BENCH_ID, 2, 87.5, 6, 'working', null, workouts[4].updated_at),
    makeSet(workouts[4].id, BENCH_ID, 3, 87.5, 6, 'working', null, workouts[4].updated_at),
    makeSet(workouts[4].id, BENCH_ID, 4, 90, 5, 'working', 'Новий рекорд!', workouts[4].updated_at),
    makeSet(workouts[4].id, INCLINE_ID, 1, 30, 10, 'working', null, workouts[4].updated_at),
    makeSet(workouts[4].id, ROW_ID, 1, 75, 8, 'working', null, workouts[4].updated_at),
    makeSet(workouts[4].id, ROW_ID, 2, 75, 8, 'working', null, workouts[4].updated_at),

    // Workout 6 (16.12)
    makeSet(workouts[5].id, BENCH_ID, 1, 60, 8, 'warmup', null, workouts[5].updated_at),
    makeSet(workouts[5].id, BENCH_ID, 2, 90, 6, 'working', null, workouts[5].updated_at),
    makeSet(workouts[5].id, BENCH_ID, 3, 92.5, 5, 'working', 'Особистий рекорд', workouts[5].updated_at),
    makeSet(workouts[5].id, BENCH_ID, 4, 92.5, 5, 'working', null, workouts[5].updated_at),
    makeSet(workouts[5].id, ROW_ID, 1, 77.5, 8, 'working', null, workouts[5].updated_at),
    makeSet(workouts[5].id, ROW_ID, 2, 77.5, 8, 'working', null, workouts[5].updated_at),
    makeSet(workouts[5].id, OHP_ID, 1, 52.5, 6, 'working', null, workouts[5].updated_at),
    makeSet(workouts[5].id, OHP_ID, 2, 52.5, 6, 'working', null, workouts[5].updated_at),
  ];

  return {
    user: { id: DEMO_USER_ID, email: 'athlete@reps.app' },
    exercises: [...DEFAULT_EXERCISES],
    templates,
    templateExercises,
    workouts,
    workoutSets,
  };
}
