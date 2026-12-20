import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import {
  DEFAULT_EXERCISES,
  exerciseInputSchema,
  templateInputSchema,
  workoutSetInputSchema,
  type Exercise,
  type ExerciseInput,
  type Template,
  type TemplateExercise,
  type TemplateInput,
  type Workout,
  type WorkoutSet,
  type WorkoutSetInput,
} from '@reps/shared';
import type {
  LocalSyncStorage,
  SyncableRecord,
  SyncEntityTable,
  SyncQueueItem,
} from '../sync/types';
import { SQLITE_SCHEMA_DDL } from './schema';

export const LOCAL_OFFLINE_USER_ID = '00000000-0000-4000-8000-000000000099';
const DB_NAME = 'reps_offline.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(SQLITE_SCHEMA_DDL);
      await seedDefaultCatalog(db);
      return db;
    })();
  }
  return dbPromise;
}

async function seedDefaultCatalog(db: SQLite.SQLiteDatabase): Promise<void> {
  for (const ex of DEFAULT_EXERCISES) {
    await db.runAsync(
      `INSERT OR IGNORE INTO exercises
        (id, owner_id, name, muscle_group, weight_unit, is_custom, updated_at, deleted_at, is_synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        ex.id,
        ex.owner_id,
        ex.name,
        ex.muscle_group,
        ex.weight_unit,
        ex.is_custom ? 1 : 0,
        ex.updated_at,
        ex.deleted_at,
      ]
    );
  }
}

async function enqueueChange(
  db: SQLite.SQLiteDatabase,
  table: SyncEntityTable,
  recordId: string,
  payload: SyncableRecord
): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO sync_queue (queue_id, entity_table, record_id, payload_json, attempts, next_retry_at, last_error, created_at)
     VALUES (?, ?, ?, ?, 0, 0, NULL, ?)
     ON CONFLICT(entity_table, record_id) DO UPDATE SET
       payload_json = excluded.payload_json,
       next_retry_at = 0,
       last_error = NULL`,
    [Crypto.randomUUID(), table, recordId, JSON.stringify(payload), now]
  );
}

export class SqliteRepository implements LocalSyncStorage {
  async checkIntegrity(): Promise<boolean> {
    try {
      const db = await getDb();
      const row = await db.getFirstAsync<{ integrity_check: string }>(
        'PRAGMA integrity_check;'
      );
      return row?.integrity_check === 'ok';
    } catch {
      return false;
    }
  }

  async resetDatabase(): Promise<void> {
    const db = await getDb();
    await db.execAsync(`
      DROP TABLE IF EXISTS sync_queue;
      DROP TABLE IF EXISTS sync_meta;
      DROP TABLE IF EXISTS workout_sets;
      DROP TABLE IF EXISTS workouts;
      DROP TABLE IF EXISTS template_exercises;
      DROP TABLE IF EXISTS templates;
      DROP TABLE IF EXISTS exercises;
    `);
    await db.execAsync(SQLITE_SCHEMA_DDL);
    await seedDefaultCatalog(db);
  }

  async listExercises(): Promise<Exercise[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{
      id: string;
      owner_id: string | null;
      name: string;
      muscle_group: Exercise['muscle_group'];
      weight_unit: Exercise['weight_unit'];
      is_custom: number;
      updated_at: string;
      deleted_at: string | null;
    }>(
      'SELECT * FROM exercises WHERE deleted_at IS NULL ORDER BY is_custom DESC, name ASC'
    );

    return rows.map((r) => ({
      ...r,
      is_custom: Boolean(r.is_custom),
    }));
  }

  async createCustomExercise(
    input: ExerciseInput,
    ownerId = LOCAL_OFFLINE_USER_ID
  ): Promise<Exercise> {
    const parsed = exerciseInputSchema.parse(input);
    const db = await getDb();
    const now = new Date().toISOString();
    const exercise: Exercise = {
      id: Crypto.randomUUID(),
      owner_id: ownerId,
      name: parsed.name,
      muscle_group: parsed.muscle_group,
      weight_unit: parsed.weight_unit,
      is_custom: true,
      updated_at: now,
      deleted_at: null,
    };

    await db.runAsync(
      `INSERT INTO exercises (id, owner_id, name, muscle_group, weight_unit, is_custom, updated_at, deleted_at, is_synced)
       VALUES (?, ?, ?, ?, ?, 1, ?, NULL, 0)`,
      [
        exercise.id,
        exercise.owner_id,
        exercise.name,
        exercise.muscle_group,
        exercise.weight_unit,
        exercise.updated_at,
      ]
    );

    await enqueueChange(db, 'exercises', exercise.id, exercise);
    return exercise;
  }

  async listTemplates(): Promise<
    Array<Template & { items: TemplateExercise[] }>
  > {
    const db = await getDb();
    const templates = await db.getAllAsync<Template>(
      'SELECT id, user_id, name, updated_at, deleted_at FROM templates WHERE deleted_at IS NULL ORDER BY updated_at DESC'
    );
    const items = await db.getAllAsync<TemplateExercise>(
      'SELECT id, template_id, exercise_id, position, target_sets, updated_at, deleted_at FROM template_exercises WHERE deleted_at IS NULL ORDER BY position ASC'
    );

    return templates.map((t) => ({
      ...t,
      items: items.filter((item) => item.template_id === t.id),
    }));
  }

  async createTemplate(
    input: TemplateInput,
    userId = LOCAL_OFFLINE_USER_ID
  ): Promise<Template> {
    const parsed = templateInputSchema.parse(input);
    const db = await getDb();
    const now = new Date().toISOString();
    const template: Template = {
      id: Crypto.randomUUID(),
      user_id: userId,
      name: parsed.name,
      updated_at: now,
      deleted_at: null,
    };

    await db.runAsync(
      `INSERT INTO templates (id, user_id, name, updated_at, deleted_at, is_synced)
       VALUES (?, ?, ?, ?, NULL, 0)`,
      [template.id, template.user_id, template.name, template.updated_at]
    );
    await enqueueChange(db, 'templates', template.id, template);

    for (let i = 0; i < parsed.exercises.length; i++) {
      const item = parsed.exercises[i];
      const te: TemplateExercise = {
        id: Crypto.randomUUID(),
        template_id: template.id,
        exercise_id: item.exercise_id,
        position: i + 1,
        target_sets: item.target_sets,
        updated_at: now,
        deleted_at: null,
      };
      await db.runAsync(
        `INSERT INTO template_exercises (id, template_id, exercise_id, position, target_sets, updated_at, deleted_at, is_synced)
         VALUES (?, ?, ?, ?, ?, ?, NULL, 0)`,
        [
          te.id,
          te.template_id,
          te.exercise_id,
          te.position,
          te.target_sets,
          te.updated_at,
        ]
      );
      await enqueueChange(db, 'template_exercises', te.id, te);
    }

    return template;
  }

  async listWorkouts(): Promise<Array<Workout & { is_synced: boolean }>> {
    const db = await getDb();
    const rows = await db.getAllAsync<
      Omit<Workout, 'deleted_at'> & { deleted_at: string | null; is_synced: number }
    >(
      'SELECT * FROM workouts WHERE deleted_at IS NULL ORDER BY started_at DESC'
    );
    return rows.map((r) => ({ ...r, is_synced: Boolean(r.is_synced) }));
  }

  async listAllWorkoutSets(): Promise<WorkoutSet[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<
      Omit<WorkoutSet, 'is_completed'> & { is_completed: number }
    >(
      'SELECT * FROM workout_sets WHERE deleted_at IS NULL ORDER BY position ASC'
    );
    return rows.map((r) => ({ ...r, is_completed: Boolean(r.is_completed) }));
  }

  async startWorkout(params: {
    title: string;
    templateId: string | null;
    userId?: string;
  }): Promise<Workout> {
    const db = await getDb();
    const now = new Date().toISOString();
    const workout: Workout = {
      id: Crypto.randomUUID(),
      user_id: params.userId ?? LOCAL_OFFLINE_USER_ID,
      template_id: params.templateId,
      title: params.title,
      started_at: now,
      finished_at: null,
      updated_at: now,
      deleted_at: null,
    };

    await db.runAsync(
      `INSERT INTO workouts (id, user_id, template_id, title, started_at, finished_at, updated_at, deleted_at, is_synced)
       VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, 0)`,
      [
        workout.id,
        workout.user_id,
        workout.template_id,
        workout.title,
        workout.started_at,
        workout.updated_at,
      ]
    );

    await enqueueChange(db, 'workouts', workout.id, workout);
    return workout;
  }

  async upsertWorkoutSet(params: {
    id?: string;
    workoutId: string;
    exerciseId: string;
    position: number;
    input: WorkoutSetInput;
  }): Promise<WorkoutSet> {
    const parsed = workoutSetInputSchema.parse(params.input);
    const db = await getDb();
    const now = new Date().toISOString();

    const record: WorkoutSet = {
      id: params.id ?? Crypto.randomUUID(),
      workout_id: params.workoutId,
      exercise_id: params.exerciseId,
      position: params.position,
      weight: parsed.weight,
      reps: parsed.reps,
      kind: parsed.kind,
      note: parsed.note ?? null,
      is_completed: parsed.is_completed,
      updated_at: now,
      deleted_at: null,
    };

    await db.runAsync(
      `INSERT INTO workout_sets
        (id, workout_id, exercise_id, position, weight, reps, kind, note, is_completed, updated_at, deleted_at, is_synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0)
       ON CONFLICT(id) DO UPDATE SET
         position = excluded.position,
         weight = excluded.weight,
         reps = excluded.reps,
         kind = excluded.kind,
         note = excluded.note,
         is_completed = excluded.is_completed,
         updated_at = excluded.updated_at,
         is_synced = 0`,
      [
        record.id,
        record.workout_id,
        record.exercise_id,
        record.position,
        record.weight,
        record.reps,
        record.kind,
        record.note,
        record.is_completed ? 1 : 0,
        record.updated_at,
      ]
    );

    await enqueueChange(db, 'workout_sets', record.id, record);
    return record;
  }

  async finishWorkout(workoutId: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE workouts SET finished_at = ?, updated_at = ?, is_synced = 0 WHERE id = ?`,
      [now, now, workoutId]
    );
    const updated = await this.getRecordById('workouts', workoutId);
    if (updated) {
      await enqueueChange(db, 'workouts', workoutId, updated);
    }
  }

  async softDeleteTemplate(templateId: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE templates SET deleted_at = ?, updated_at = ?, is_synced = 0 WHERE id = ?`,
      [now, now, templateId]
    );
    const updatedTpl = await this.getRecordById('templates', templateId);
    if (updatedTpl) {
      await enqueueChange(db, 'templates', templateId, updatedTpl);
    }

    const items = await db.getAllAsync<{ id: string }>(
      `SELECT id FROM template_exercises WHERE template_id = ? AND deleted_at IS NULL`,
      [templateId]
    );
    for (const item of items) {
      await db.runAsync(
        `UPDATE template_exercises SET deleted_at = ?, updated_at = ?, is_synced = 0 WHERE id = ?`,
        [now, now, item.id]
      );
      const updatedItem = await this.getRecordById('template_exercises', item.id);
      if (updatedItem) {
        await enqueueChange(db, 'template_exercises', item.id, updatedItem);
      }
    }
  }

  async softDeleteWorkoutSet(setId: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE workout_sets SET deleted_at = ?, updated_at = ?, is_synced = 0 WHERE id = ?`,
      [now, now, setId]
    );
    const updatedSet = await this.getRecordById('workout_sets', setId);
    if (updatedSet) {
      await enqueueChange(db, 'workout_sets', setId, updatedSet);
    }
  }

  async softDeleteWorkout(workoutId: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE workouts SET deleted_at = ?, updated_at = ?, is_synced = 0 WHERE id = ?`,
      [now, now, workoutId]
    );
    const updated = await this.getRecordById('workouts', workoutId);
    if (updated) {
      await enqueueChange(db, 'workouts', workoutId, updated);
    }

    const sets = await db.getAllAsync<{ id: string }>(
      `SELECT id FROM workout_sets WHERE workout_id = ? AND deleted_at IS NULL`,
      [workoutId]
    );
    for (const s of sets) {
      await db.runAsync(
        `UPDATE workout_sets SET deleted_at = ?, updated_at = ?, is_synced = 0 WHERE id = ?`,
        [now, now, s.id]
      );
      const updatedSet = await this.getRecordById('workout_sets', s.id);
      if (updatedSet) {
        await enqueueChange(db, 'workout_sets', s.id, updatedSet);
      }
    }
  }

  async getPendingQueueItems(): Promise<SyncQueueItem[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{
      queue_id: string;
      entity_table: SyncEntityTable;
      record_id: string;
      payload_json: string;
      attempts: number;
      next_retry_at: number;
      last_error: string | null;
      created_at: string;
    }>('SELECT * FROM sync_queue ORDER BY created_at ASC');

    return rows.map((r) => ({
      queueId: r.queue_id,
      entityTable: r.entity_table,
      recordId: r.record_id,
      payload: JSON.parse(r.payload_json) as SyncableRecord,
      attempts: r.attempts,
      nextRetryAt: r.next_retry_at,
      lastError: r.last_error,
      createdAt: r.created_at,
    }));
  }

  async removeQueueItem(
    queueId: string,
    table: SyncEntityTable,
    recordId: string
  ): Promise<void> {
    const db = await getDb();
    await db.runAsync('DELETE FROM sync_queue WHERE queue_id = ?', [queueId]);
    await db.runAsync(`UPDATE ${table} SET is_synced = 1 WHERE id = ?`, [
      recordId,
    ]);
  }

  async markQueueItemFailed(
    queueId: string,
    attempts: number,
    nextRetryAt: number,
    errorMessage: string
  ): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE sync_queue
       SET attempts = ?, next_retry_at = ?, last_error = ?
       WHERE queue_id = ?`,
      [attempts, nextRetryAt, errorMessage, queueId]
    );
  }

  async getRecordById(
    table: SyncEntityTable,
    id: string
  ): Promise<SyncableRecord | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<SyncableRecord>(
      `SELECT * FROM ${table} WHERE id = ?`,
      [id]
    );
    if (!row) return null;
    const formatted = { ...row };
    if ('is_custom' in formatted) {
      formatted.is_custom = Boolean(formatted.is_custom);
    }
    if ('is_completed' in formatted) {
      formatted.is_completed = Boolean(formatted.is_completed);
    }
    delete formatted.is_synced;
    return formatted;
  }

  async applyRemoteRecord(
    table: SyncEntityTable,
    record: SyncableRecord
  ): Promise<void> {
    const db = await getDb();
    if (table === 'exercises') {
      await db.runAsync(
        `INSERT INTO exercises (id, owner_id, name, muscle_group, weight_unit, is_custom, updated_at, deleted_at, is_synced)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           muscle_group = excluded.muscle_group,
           weight_unit = excluded.weight_unit,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at,
           is_synced = 1`,
        [
          String(record.id),
          (record.owner_id as string | null) ?? null,
          String(record.name),
          String(record.muscle_group),
          String(record.weight_unit ?? 'kg'),
          record.is_custom ? 1 : 0,
          String(record.updated_at),
          (record.deleted_at as string | null) ?? null,
        ]
      );
      return;
    }

    if (table === 'templates') {
      await db.runAsync(
        `INSERT INTO templates (id, user_id, name, updated_at, deleted_at, is_synced)
         VALUES (?, ?, ?, ?, ?, 1)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at,
           is_synced = 1`,
        [
          String(record.id),
          String(record.user_id),
          String(record.name),
          String(record.updated_at),
          (record.deleted_at as string | null) ?? null,
        ]
      );
      return;
    }

    if (table === 'template_exercises') {
      await db.runAsync(
        `INSERT INTO template_exercises (id, template_id, exercise_id, position, target_sets, updated_at, deleted_at, is_synced)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)
         ON CONFLICT(id) DO UPDATE SET
           position = excluded.position,
           target_sets = excluded.target_sets,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at,
           is_synced = 1`,
        [
          String(record.id),
          String(record.template_id),
          String(record.exercise_id),
          Number(record.position),
          Number(record.target_sets),
          String(record.updated_at),
          (record.deleted_at as string | null) ?? null,
        ]
      );
      return;
    }

    if (table === 'workouts') {
      await db.runAsync(
        `INSERT INTO workouts (id, user_id, template_id, title, started_at, finished_at, updated_at, deleted_at, is_synced)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON CONFLICT(id) DO UPDATE SET
           template_id = excluded.template_id,
           title = excluded.title,
           started_at = excluded.started_at,
           finished_at = excluded.finished_at,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at,
           is_synced = 1`,
        [
          String(record.id),
          String(record.user_id),
          (record.template_id as string | null) ?? null,
          String(record.title ?? 'Тренування'),
          String(record.started_at),
          (record.finished_at as string | null) ?? null,
          String(record.updated_at),
          (record.deleted_at as string | null) ?? null,
        ]
      );
      return;
    }

    if (table === 'workout_sets') {
      await db.runAsync(
        `INSERT INTO workout_sets (id, workout_id, exercise_id, position, weight, reps, kind, note, is_completed, updated_at, deleted_at, is_synced)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON CONFLICT(id) DO UPDATE SET
           position = excluded.position,
           weight = excluded.weight,
           reps = excluded.reps,
           kind = excluded.kind,
           note = excluded.note,
           is_completed = excluded.is_completed,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at,
           is_synced = 1`,
        [
          String(record.id),
          String(record.workout_id),
          String(record.exercise_id),
          Number(record.position),
          Number(record.weight),
          Number(record.reps),
          String(record.kind ?? 'working'),
          (record.note as string | null) ?? null,
          record.is_completed ? 1 : 0,
          String(record.updated_at),
          (record.deleted_at as string | null) ?? null,
        ]
      );
    }
  }

  async getLastSyncWatermark(): Promise<string | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM sync_meta WHERE key = 'last_sync_at'"
    );
    return row?.value ?? null;
  }

  async setLastSyncWatermark(isoTimestamp: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO sync_meta (key, value) VALUES ('last_sync_at', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [isoTimestamp]
    );
  }

  async reassignLocalUserRecords(newUserId: string): Promise<number> {
    const db = await getDb();
    await db.runAsync(
      'UPDATE workouts SET user_id = ? WHERE user_id = ?',
      [newUserId, LOCAL_OFFLINE_USER_ID]
    );
    await db.runAsync(
      'UPDATE templates SET user_id = ? WHERE user_id = ?',
      [newUserId, LOCAL_OFFLINE_USER_ID]
    );
    await db.runAsync(
      'UPDATE exercises SET owner_id = ? WHERE owner_id = ? AND is_custom = 1',
      [newUserId, LOCAL_OFFLINE_USER_ID]
    );

    const pending = await this.getPendingQueueItems();
    for (const item of pending) {
      const nextPayload = { ...item.payload };
      if (nextPayload.user_id === LOCAL_OFFLINE_USER_ID) {
        nextPayload.user_id = newUserId;
      }
      if (nextPayload.owner_id === LOCAL_OFFLINE_USER_ID) {
        nextPayload.owner_id = newUserId;
      }
      await db.runAsync(
        'UPDATE sync_queue SET payload_json = ? WHERE queue_id = ?',
        [JSON.stringify(nextPayload), item.queueId]
      );
    }
    return pending.length;
  }
}

export const mobileRepository = new SqliteRepository();
