import { z } from 'zod';

export const muscleGroupValues = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
  'full_body',
] as const;

export const muscleGroupSchema = z.enum(muscleGroupValues);
export type MuscleGroup = z.infer<typeof muscleGroupSchema>;

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  chest: 'Груди',
  back: 'Спина',
  legs: 'Ноги',
  shoulders: 'Плечі',
  arms: 'Руки',
  core: 'Кор',
  full_body: 'Усе тіло',
};

export const weightUnitValues = ['kg', 'lbs'] as const;
export const weightUnitSchema = z.enum(weightUnitValues);
export type WeightUnit = z.infer<typeof weightUnitSchema>;

export const setKindValues = ['working', 'warmup'] as const;
export const setKindSchema = z.enum(setKindValues);
export type SetKind = z.infer<typeof setKindSchema>;

export const SET_KIND_LABELS: Record<SetKind, string> = {
  working: 'Робочий',
  warmup: 'Розминка',
};

export const uuidSchema = z.string().uuid('Некоректний UUID');
export const isoDateTimeSchema = z.string().datetime({ offset: true }).or(
  z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Некоректний формат дати й часу',
  })
);

/**
 * AC-05: Вага від 0 до 1000, крок 0,25
 */
export const weightSchema = z
  .number({ invalid_type_error: 'Введіть числове значення ваги' })
  .finite('Вага має бути скінченним числом')
  .min(0, 'Вага не може бути меншою за 0')
  .max(1000, 'Вага не може перевищувати 1000')
  .refine((value) => Math.abs(Math.round(value * 4) - value * 4) < 1e-6, {
    message: 'Вага повинна мати крок 0.25',
  });

/**
 * AC-05: Повторення — ціле від 1 до 100
 */
export const repsSchema = z
  .number({ invalid_type_error: 'Введіть кількість повторень' })
  .int('Кількість повторень має бути цілим числом')
  .min(1, 'Мінімум 1 повторення')
  .max(100, 'Максимум 100 повторень');

/**
 * AC-05: Назва вправи — від 2 до 60 символів
 */
export const exerciseNameSchema = z
  .string()
  .trim()
  .min(2, 'Назва вправи має містити щонайменше 2 символи')
  .max(60, 'Назва вправи не може перевищувати 60 символів');

/**
 * AC-05: Назва шаблону — від 2 до 60 символів
 */
export const templateNameSchema = z
  .string()
  .trim()
  .min(2, 'Назва шаблону має містити щонайменше 2 символи')
  .max(60, 'Назва шаблону не може перевищувати 60 символів');

export const noteSchema = z
  .string()
  .trim()
  .max(250, 'Нотатка не може перевищувати 250 символів')
  .nullable()
  .optional();

/**
 * Form input schemas (AC-03 & AC-05)
 */
export const workoutSetInputSchema = z.object({
  weight: weightSchema,
  reps: repsSchema,
  kind: setKindSchema.default('working'),
  note: noteSchema,
  is_completed: z.boolean().default(false),
});
export type WorkoutSetInput = z.infer<typeof workoutSetInputSchema>;

export const exerciseInputSchema = z.object({
  name: exerciseNameSchema,
  muscle_group: muscleGroupSchema,
  weight_unit: weightUnitSchema.default('kg'),
});
export type ExerciseInput = z.infer<typeof exerciseInputSchema>;

export const templateExerciseInputSchema = z.object({
  exercise_id: uuidSchema,
  position: z.number().int().min(1),
  target_sets: z.number().int().min(1).max(20),
});
export type TemplateExerciseInput = z.infer<typeof templateExerciseInputSchema>;

export const templateInputSchema = z.object({
  name: templateNameSchema,
  exercises: z
    .array(templateExerciseInputSchema)
    .min(1, 'Додайте хоча б одну вправу до шаблону'),
});
export type TemplateInput = z.infer<typeof templateInputSchema>;

export const authCredentialsSchema = z.object({
  email: z.string().trim().email('Введіть коректну електронну пошту'),
  password: z.string().min(6, 'Пароль має містити щонайменше 6 символів'),
});
export type AuthCredentialsInput = z.infer<typeof authCredentialsSchema>;

/**
 * Database entity schemas (AC-04, snake_case)
 */
export const exerciseSchema = z.object({
  id: uuidSchema,
  owner_id: uuidSchema.nullable(),
  name: exerciseNameSchema,
  muscle_group: muscleGroupSchema,
  weight_unit: weightUnitSchema.default('kg'),
  is_custom: z.boolean(),
  updated_at: isoDateTimeSchema,
  deleted_at: isoDateTimeSchema.nullable().default(null),
});
export type Exercise = z.infer<typeof exerciseSchema>;

export const templateSchema = z.object({
  id: uuidSchema,
  user_id: uuidSchema,
  name: templateNameSchema,
  updated_at: isoDateTimeSchema,
  deleted_at: isoDateTimeSchema.nullable().default(null),
});
export type Template = z.infer<typeof templateSchema>;

export const templateExerciseSchema = z.object({
  id: uuidSchema,
  template_id: uuidSchema,
  exercise_id: uuidSchema,
  position: z.number().int().min(1),
  target_sets: z.number().int().min(1).max(20),
  updated_at: isoDateTimeSchema,
  deleted_at: isoDateTimeSchema.nullable().default(null),
});
export type TemplateExercise = z.infer<typeof templateExerciseSchema>;

export const workoutSchema = z
  .object({
    id: uuidSchema,
    user_id: uuidSchema,
    template_id: uuidSchema.nullable(),
    title: z.string().trim().min(1).max(80).default('Тренування'),
    started_at: isoDateTimeSchema,
    finished_at: isoDateTimeSchema.nullable(),
    updated_at: isoDateTimeSchema,
    deleted_at: isoDateTimeSchema.nullable().default(null),
  })
  .refine(
    (workout) => {
      if (!workout.finished_at) return true;
      return Date.parse(workout.finished_at) >= Date.parse(workout.started_at);
    },
    {
      message: 'Час завершення не може бути раніше часу початку',
      path: ['finished_at'],
    }
  );
export type Workout = z.infer<typeof workoutSchema>;

export const workoutSetSchema = z.object({
  id: uuidSchema,
  workout_id: uuidSchema,
  exercise_id: uuidSchema,
  position: z.number().int().min(1),
  weight: weightSchema,
  reps: repsSchema,
  kind: setKindSchema,
  note: z.string().max(250).nullable().default(null),
  is_completed: z.boolean().default(true),
  updated_at: isoDateTimeSchema,
  deleted_at: isoDateTimeSchema.nullable().default(null),
});
export type WorkoutSet = z.infer<typeof workoutSetSchema>;

/**
 * Default global catalog exercises (shared across SQL seed, mobile offline seed, and web)
 */
export const DEFAULT_EXERCISES: Exercise[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    owner_id: null,
    name: 'Жим штанги лежачи',
    muscle_group: 'chest',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    owner_id: null,
    name: 'Жим гантелей на похилій лаві',
    muscle_group: 'chest',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    owner_id: null,
    name: 'Присідання зі штангою',
    muscle_group: 'legs',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    owner_id: null,
    name: 'Румунська тяга',
    muscle_group: 'legs',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    owner_id: null,
    name: 'Станова тяга',
    muscle_group: 'back',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111106',
    owner_id: null,
    name: 'Тяга штанги в нахилі',
    muscle_group: 'back',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111107',
    owner_id: null,
    name: 'Підтягування',
    muscle_group: 'back',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111108',
    owner_id: null,
    name: 'Армійський жим стоячи',
    muscle_group: 'shoulders',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111109',
    owner_id: null,
    name: 'Махи гантелями в сторони',
    muscle_group: 'shoulders',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111110',
    owner_id: null,
    name: 'Підйом штанги на біцепс',
    muscle_group: 'arms',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111111',
    owner_id: null,
    name: 'Віджимання на брусах',
    muscle_group: 'arms',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111112',
    owner_id: null,
    name: 'Скручування на прес із вагою',
    muscle_group: 'core',
    weight_unit: 'kg',
    is_custom: false,
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
];
