import {
  buildExerciseProgressSeries,
  exerciseInputSchema,
  roundToTwo,
  templateInputSchema,
  workoutSetInputSchema,
  type Exercise,
  type ExerciseInput,
  type ExerciseProgressPoint,
  type Template,
  type TemplateExercise,
  type TemplateInput,
  type Workout,
  type WorkoutSet,
  type WorkoutSetInput,
} from '@reps/shared';
import {
  createDemoSeedState,
  DEMO_USER_ID,
  type LocalStoreState,
} from './demoSeed';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

const STORAGE_KEY = 'reps_web_store_v1';

function loadLocalStore(): LocalStoreState {
  if (typeof window === 'undefined') {
    return createDemoSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createDemoSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as LocalStoreState;
  } catch {
    return createDemoSeedState();
  }
}

function saveLocalStore(state: LocalStoreState): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export interface DashboardSnapshot {
  mode: 'supabase' | 'local-demo';
  user: { id: string; email: string } | null;
  exercises: Exercise[];
  templates: Array<Template & { items: TemplateExercise[] }>;
  workouts: Workout[];
  workoutSets: WorkoutSet[];
}

export interface ExerciseProgressViewRow {
  user_id: string;
  exercise_id: string;
  exercise_name: string;
  muscle_group: string;
  workout_id: string;
  started_at: string;
  workout_date: string;
  max_weight: number;
  estimated_1rm: number;
  session_volume: number;
  working_sets_count: number;
}

function buildLocalSnapshot(state: LocalStoreState): DashboardSnapshot {
  const activeExercises = state.exercises.filter((e) => !e.deleted_at);
  const activeTemplates = state.templates
    .filter((t) => !t.deleted_at)
    .map((t) => ({
      ...t,
      items: state.templateExercises
        .filter((te) => te.template_id === t.id && !te.deleted_at)
        .sort((a, b) => a.position - b.position),
    }));
  const activeWorkouts = state.workouts
    .filter((w) => !w.deleted_at)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const activeSets = state.workoutSets.filter((s) => !s.deleted_at);

  return {
    mode: 'local-demo',
    user: state.user,
    exercises: activeExercises,
    templates: activeTemplates,
    workouts: activeWorkouts,
    workoutSets: activeSets,
  };
}

export async function fetchDashboardSnapshot(): Promise<DashboardSnapshot> {
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    return buildLocalSnapshot(loadLocalStore());
  }

  try {
    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user
      ? { id: authData.user.id, email: authData.user.email ?? '' }
      : null;

    const [exercisesRes, templatesRes, templateItemsRes, workoutsRes, setsRes] =
      await Promise.all([
        supabase.from('exercises').select('*').is('deleted_at', null).order('name'),
        supabase
          .from('templates')
          .select('*')
          .is('deleted_at', null)
          .order('updated_at', { ascending: false }),
        supabase
          .from('template_exercises')
          .select('*')
          .is('deleted_at', null)
          .order('position', { ascending: true }),
        supabase
          .from('workouts')
          .select('*')
          .is('deleted_at', null)
          .order('started_at', { ascending: false })
          .limit(200),
        supabase
          .from('workout_sets')
          .select('*')
          .is('deleted_at', null)
          .order('position', { ascending: true })
          .limit(2000),
      ]);

    if (exercisesRes.error && workoutsRes.error) {
      return buildLocalSnapshot(loadLocalStore());
    }

    const templateItems = (templateItemsRes.data ?? []) as TemplateExercise[];
    const templates = ((templatesRes.data ?? []) as Template[]).map((t) => ({
      ...t,
      items: templateItems.filter((item) => item.template_id === t.id),
    }));

    return {
      mode: 'supabase',
      user,
      exercises: (exercisesRes.data ?? []) as Exercise[],
      templates,
      workouts: (workoutsRes.data ?? []) as Workout[],
      workoutSets: ((setsRes.data ?? []) as WorkoutSet[]).map((s) => ({
        ...s,
        weight: Number(s.weight),
      })),
    };
  } catch {
    return buildLocalSnapshot(loadLocalStore());
  }
}

export async function fetchExerciseProgressSeries(
  exerciseId: string,
  fallbackWorkouts: Workout[],
  fallbackSets: WorkoutSet[]
): Promise<ExerciseProgressPoint[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    return buildExerciseProgressSeries(
      exerciseId,
      fallbackWorkouts,
      fallbackSets
    );
  }

  try {
    const { data, error } = await supabase
      .from('exercise_progress')
      .select('*')
      .eq('exercise_id', exerciseId)
      .order('started_at', { ascending: true });

    if (error || !data) {
      return buildExerciseProgressSeries(
        exerciseId,
        fallbackWorkouts,
        fallbackSets
      );
    }

    const rows = data as ExerciseProgressViewRow[];
    let runningMaxWeight = 0;
    let runningMax1RM = 0;
    let runningMaxVolume = 0;

    return rows.map((row) => {
      const maxWeight = roundToTwo(Number(row.max_weight));
      const bestEstimated1RM = roundToTwo(Number(row.estimated_1rm));
      const sessionVolume = roundToTwo(Number(row.session_volume));

      const isWeightRecord = maxWeight > runningMaxWeight && maxWeight > 0;
      const is1RMRecord = bestEstimated1RM > runningMax1RM && bestEstimated1RM > 0;
      const isVolumeRecord = sessionVolume > runningMaxVolume && sessionVolume > 0;

      if (isWeightRecord) runningMaxWeight = maxWeight;
      if (is1RMRecord) runningMax1RM = bestEstimated1RM;
      if (isVolumeRecord) runningMaxVolume = sessionVolume;

      const iso = String(row.workout_date ?? row.started_at).slice(0, 10);
      const [, month, day] = iso.split('-');

      return {
        workoutId: row.workout_id,
        date: iso,
        dateLabel: `${day}.${month}`,
        maxWeight,
        bestEstimated1RM,
        sessionVolume,
        setsCount: Number(row.working_sets_count),
        isWeightRecord,
        is1RMRecord,
        isVolumeRecord,
      };
    });
  } catch {
    return buildExerciseProgressSeries(
      exerciseId,
      fallbackWorkouts,
      fallbackSets
    );
  }
}

export async function createCustomExercise(
  input: ExerciseInput
): Promise<Exercise> {
  const parsed = exerciseInputSchema.parse(input);
  const now = new Date().toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = loadLocalStore();
    const record: Exercise = {
      id: crypto.randomUUID(),
      owner_id: state.user?.id ?? DEMO_USER_ID,
      name: parsed.name,
      muscle_group: parsed.muscle_group,
      weight_unit: parsed.weight_unit,
      is_custom: true,
      updated_at: now,
      deleted_at: null,
    };
    state.exercises.push(record);
    saveLocalStore(state);
    return record;
  }

  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    throw new Error('Увійдіть у систему, щоб створити власну вправу');
  }

  const record: Exercise = {
    id: crypto.randomUUID(),
    owner_id: authData.user.id,
    name: parsed.name,
    muscle_group: parsed.muscle_group,
    weight_unit: parsed.weight_unit,
    is_custom: true,
    updated_at: now,
    deleted_at: null,
  };

  const { error } = await supabase.from('exercises').insert(record);
  if (error) throw new Error(error.message);
  return record;
}

export async function createWorkoutTemplate(
  input: TemplateInput
): Promise<Template> {
  const parsed = templateInputSchema.parse(input);
  const now = new Date().toISOString();
  const templateId = crypto.randomUUID();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = loadLocalStore();
    const template: Template = {
      id: templateId,
      user_id: state.user?.id ?? DEMO_USER_ID,
      name: parsed.name,
      updated_at: now,
      deleted_at: null,
    };
    const items: TemplateExercise[] = parsed.exercises.map((item, idx) => ({
      id: crypto.randomUUID(),
      template_id: templateId,
      exercise_id: item.exercise_id,
      position: idx + 1,
      target_sets: item.target_sets,
      updated_at: now,
      deleted_at: null,
    }));
    state.templates.unshift(template);
    state.templateExercises.push(...items);
    saveLocalStore(state);
    return template;
  }

  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    throw new Error('Увійдіть у систему для створення шаблону');
  }

  const template: Template = {
    id: templateId,
    user_id: authData.user.id,
    name: parsed.name,
    updated_at: now,
    deleted_at: null,
  };

  const { error: tErr } = await supabase.from('templates').insert(template);
  if (tErr) throw new Error(tErr.message);

  const items: TemplateExercise[] = parsed.exercises.map((item, idx) => ({
    id: crypto.randomUUID(),
    template_id: templateId,
    exercise_id: item.exercise_id,
    position: idx + 1,
    target_sets: item.target_sets,
    updated_at: now,
    deleted_at: null,
  }));

  const { error: itemsErr } = await supabase
    .from('template_exercises')
    .insert(items);
  if (itemsErr) throw new Error(itemsErr.message);

  return template;
}

export async function updateWorkoutTemplate(
  templateId: string,
  input: TemplateInput
): Promise<void> {
  const parsed = templateInputSchema.parse(input);
  const now = new Date().toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = loadLocalStore();
    state.templates = state.templates.map((t) =>
      t.id === templateId ? { ...t, name: parsed.name, updated_at: now } : t
    );
    state.templateExercises = state.templateExercises.map((te) =>
      te.template_id === templateId && !te.deleted_at
        ? { ...te, deleted_at: now, updated_at: now }
        : te
    );
    const nextItems: TemplateExercise[] = parsed.exercises.map((item, idx) => ({
      id: crypto.randomUUID(),
      template_id: templateId,
      exercise_id: item.exercise_id,
      position: idx + 1,
      target_sets: item.target_sets,
      updated_at: now,
      deleted_at: null,
    }));
    state.templateExercises.push(...nextItems);
    saveLocalStore(state);
    return;
  }

  const { error: tErr } = await supabase
    .from('templates')
    .update({ name: parsed.name, updated_at: now })
    .eq('id', templateId);
  if (tErr) throw new Error(tErr.message);

  const { error: delErr } = await supabase
    .from('template_exercises')
    .update({ deleted_at: now, updated_at: now })
    .eq('template_id', templateId)
    .is('deleted_at', null);
  if (delErr) throw new Error(delErr.message);

  const nextItems: TemplateExercise[] = parsed.exercises.map((item, idx) => ({
    id: crypto.randomUUID(),
    template_id: templateId,
    exercise_id: item.exercise_id,
    position: idx + 1,
    target_sets: item.target_sets,
    updated_at: now,
    deleted_at: null,
  }));

  const { error: insErr } = await supabase
    .from('template_exercises')
    .insert(nextItems);
  if (insErr) throw new Error(insErr.message);
}

export async function softDeleteTemplate(templateId: string): Promise<void> {
  const now = new Date().toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = loadLocalStore();
    state.templates = state.templates.map((t) =>
      t.id === templateId ? { ...t, deleted_at: now, updated_at: now } : t
    );
    state.templateExercises = state.templateExercises.map((te) =>
      te.template_id === templateId
        ? { ...te, deleted_at: now, updated_at: now }
        : te
    );
    saveLocalStore(state);
    return;
  }

  const { error: itemsErr } = await supabase
    .from('template_exercises')
    .update({ deleted_at: now, updated_at: now })
    .eq('template_id', templateId)
    .is('deleted_at', null);
  if (itemsErr) throw new Error(itemsErr.message);

  const { error } = await supabase
    .from('templates')
    .update({ deleted_at: now, updated_at: now })
    .eq('id', templateId);
  if (error) throw new Error(error.message);
}

export async function saveCompletedWorkout(params: {
  title: string;
  templateId: string | null;
  startedAt: string;
  sets: Array<{
    exercise_id: string;
    position: number;
    weight: number;
    reps: number;
    kind: 'working' | 'warmup';
    note: string | null;
  }>;
}): Promise<Workout> {
  const now = new Date().toISOString();
  const workoutId = crypto.randomUUID();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = loadLocalStore();
    const workout: Workout = {
      id: workoutId,
      user_id: state.user?.id ?? DEMO_USER_ID,
      template_id: params.templateId,
      title: params.title,
      started_at: params.startedAt,
      finished_at: now,
      updated_at: now,
      deleted_at: null,
    };
    const sets: WorkoutSet[] = params.sets.map((s) => ({
      id: crypto.randomUUID(),
      workout_id: workoutId,
      exercise_id: s.exercise_id,
      position: s.position,
      weight: s.weight,
      reps: s.reps,
      kind: s.kind,
      note: s.note,
      is_completed: true,
      updated_at: now,
      deleted_at: null,
    }));
    state.workouts.unshift(workout);
    state.workoutSets.push(...sets);
    saveLocalStore(state);
    return workout;
  }

  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    throw new Error('Увійдіть у систему для збереження тренування');
  }

  const workout: Workout = {
    id: workoutId,
    user_id: authData.user.id,
    template_id: params.templateId,
    title: params.title,
    started_at: params.startedAt,
    finished_at: now,
    updated_at: now,
    deleted_at: null,
  };

  const { error: wErr } = await supabase.from('workouts').upsert(workout);
  if (wErr) throw new Error(wErr.message);

  const sets: WorkoutSet[] = params.sets.map((s) => ({
    id: crypto.randomUUID(),
    workout_id: workoutId,
    exercise_id: s.exercise_id,
    position: s.position,
    weight: s.weight,
    reps: s.reps,
    kind: s.kind,
    note: s.note,
    is_completed: true,
    updated_at: now,
    deleted_at: null,
  }));

  if (sets.length > 0) {
    const { error: sErr } = await supabase.from('workout_sets').upsert(sets);
    if (sErr) throw new Error(sErr.message);
  }

  return workout;
}

export async function updateWorkoutSetById(
  setId: string,
  input: WorkoutSetInput
): Promise<void> {
  const parsed = workoutSetInputSchema.parse(input);
  const now = new Date().toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = loadLocalStore();
    state.workoutSets = state.workoutSets.map((s) =>
      s.id === setId
        ? {
            ...s,
            weight: parsed.weight,
            reps: parsed.reps,
            kind: parsed.kind,
            note: parsed.note ?? null,
            is_completed: parsed.is_completed,
            updated_at: now,
          }
        : s
    );
    saveLocalStore(state);
    return;
  }

  const { error } = await supabase
    .from('workout_sets')
    .update({
      weight: parsed.weight,
      reps: parsed.reps,
      kind: parsed.kind,
      note: parsed.note ?? null,
      is_completed: parsed.is_completed,
      updated_at: now,
    })
    .eq('id', setId);
  if (error) throw new Error(error.message);
}

export async function softDeleteWorkoutSet(setId: string): Promise<void> {
  const now = new Date().toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = loadLocalStore();
    state.workoutSets = state.workoutSets.map((s) =>
      s.id === setId ? { ...s, deleted_at: now, updated_at: now } : s
    );
    saveLocalStore(state);
    return;
  }

  const { error } = await supabase
    .from('workout_sets')
    .update({ deleted_at: now, updated_at: now })
    .eq('id', setId);
  if (error) throw new Error(error.message);
}

export async function softDeleteWorkout(workoutId: string): Promise<void> {
  const now = new Date().toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = loadLocalStore();
    state.workouts = state.workouts.map((w) =>
      w.id === workoutId ? { ...w, deleted_at: now, updated_at: now } : w
    );
    state.workoutSets = state.workoutSets.map((s) =>
      s.workout_id === workoutId
        ? { ...s, deleted_at: now, updated_at: now }
        : s
    );
    saveLocalStore(state);
    return;
  }

  const { error: setsErr } = await supabase
    .from('workout_sets')
    .update({ deleted_at: now, updated_at: now })
    .eq('workout_id', workoutId)
    .is('deleted_at', null);
  if (setsErr) throw new Error(setsErr.message);

  const { error } = await supabase
    .from('workouts')
    .update({ deleted_at: now, updated_at: now })
    .eq('id', workoutId);
  if (error) throw new Error(error.message);
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = loadLocalStore();
    state.user = { id: DEMO_USER_ID, email };
    saveLocalStore(state);
    return;
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function registerWithEmail(
  email: string,
  password: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = loadLocalStore();
    state.user = { id: DEMO_USER_ID, email };
    saveLocalStore(state);
    return;
  }
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) throw new Error(error.message);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return;
  }
  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}/reset-password`
      : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (error) throw new Error(error.message);
}

export async function updateRecoveredPassword(
  newPassword: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return;
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

export function subscribePasswordRecovery(onRecovery: () => void): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return () => {};
  }
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      onRecovery();
    }
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = loadLocalStore();
    state.user = null;
    saveLocalStore(state);
    return;
  }
  await supabase.auth.signOut();
}

export async function deleteOwnAccount(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    return;
  }
  const { error } = await supabase.rpc('delete_own_account');
  if (error) throw new Error(error.message);
  await supabase.auth.signOut();
}
