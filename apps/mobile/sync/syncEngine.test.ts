import { describe, expect, it } from 'vitest';
import { computeRetryBackoffMs, SyncEngine } from './syncEngine';
import {
  SessionExpiredError,
  type LocalSyncStorage,
  type RemoteSyncTransport,
  type SyncableRecord,
  type SyncEntityTable,
  type SyncQueueItem,
} from './types';

class InMemorySyncStorage implements LocalSyncStorage {
  healthy = true;
  watermark: string | null = null;
  queue: SyncQueueItem[] = [];
  tables: Record<SyncEntityTable, Map<string, SyncableRecord>> = {
    exercises: new Map(),
    templates: new Map(),
    template_exercises: new Map(),
    workouts: new Map(),
    workout_sets: new Map(),
  };

  enqueue(table: SyncEntityTable, record: SyncableRecord) {
    this.tables[table].set(record.id, { ...record });
    this.queue.push({
      queueId: `q-${table}-${record.id}`,
      entityTable: table,
      recordId: record.id,
      payload: { ...record },
      attempts: 0,
      nextRetryAt: 0,
      lastError: null,
      createdAt: record.updated_at,
    });
  }

  async checkIntegrity(): Promise<boolean> {
    return this.healthy;
  }

  async resetDatabase(): Promise<void> {
    this.healthy = true;
    this.watermark = null;
    this.queue = [];
    for (const map of Object.values(this.tables)) {
      map.clear();
    }
  }

  async getPendingQueueItems(): Promise<SyncQueueItem[]> {
    return [...this.queue];
  }

  async removeQueueItem(queueId: string): Promise<void> {
    this.queue = this.queue.filter((q) => q.queueId !== queueId);
  }

  async markQueueItemFailed(
    queueId: string,
    attempts: number,
    nextRetryAt: number,
    errorMessage: string
  ): Promise<void> {
    this.queue = this.queue.map((q) =>
      q.queueId === queueId
        ? { ...q, attempts, nextRetryAt, lastError: errorMessage }
        : q
    );
  }

  async getRecordById(
    table: SyncEntityTable,
    id: string
  ): Promise<SyncableRecord | null> {
    return this.tables[table].get(id) ?? null;
  }

  async applyRemoteRecord(
    table: SyncEntityTable,
    record: SyncableRecord
  ): Promise<void> {
    this.tables[table].set(record.id, { ...record });
  }

  async getLastSyncWatermark(): Promise<string | null> {
    return this.watermark;
  }

  async setLastSyncWatermark(isoTimestamp: string): Promise<void> {
    this.watermark = isoTimestamp;
  }

  async reassignLocalUserRecords(newUserId: string): Promise<number> {
    for (const item of this.queue) {
      if ('user_id' in item.payload) {
        item.payload.user_id = newUserId;
      }
    }
    for (const w of this.tables.workouts.values()) {
      w.user_id = newUserId;
    }
    return this.queue.length;
  }
}

class MockRemoteTransport implements RemoteSyncTransport {
  authenticated = true;
  shouldFailNetwork = false;
  shouldExpireMidPush = false;
  pushedOrder: Array<{ table: SyncEntityTable; id: string }> = [];
  remoteTables: Record<SyncEntityTable, Map<string, SyncableRecord>> = {
    exercises: new Map(),
    templates: new Map(),
    template_exercises: new Map(),
    workouts: new Map(),
    workout_sets: new Map(),
  };

  async isAuthenticated(): Promise<boolean> {
    return this.authenticated;
  }

  async upsertRecord(
    table: SyncEntityTable,
    record: SyncableRecord
  ): Promise<void> {
    if (this.shouldExpireMidPush) {
      throw new SessionExpiredError();
    }
    if (this.shouldFailNetwork) {
      throw new Error('Network unreachable');
    }
    this.pushedOrder.push({ table, id: record.id });
    this.remoteTables[table].set(record.id, { ...record });
  }

  async fetchChangesSince(
    table: SyncEntityTable,
    sinceIso: string | null
  ): Promise<SyncableRecord[]> {
    const all = Array.from(this.remoteTables[table].values());
    if (!sinceIso) return all;
    return all.filter(
      (row) => Date.parse(row.updated_at) > Date.parse(sinceIso)
    );
  }
}

describe('Mobile Offline-First SyncEngine (AC-02, AC-06, AC-07, AC-13)', () => {
  it('computes exponential retry backoff capped at 5 minutes', () => {
    expect(computeRetryBackoffMs(1)).toBe(2000);
    expect(computeRetryBackoffMs(2)).toBe(4000);
    expect(computeRetryBackoffMs(3)).toBe(8000);
    expect(computeRetryBackoffMs(20)).toBe(300_000);
  });

  it('pushes workouts before workout_sets regardless of enqueue order', async () => {
    const storage = new InMemorySyncStorage();
    const transport = new MockRemoteTransport();
    const engine = new SyncEngine(storage, transport);

    // Enqueue set first, workout second
    storage.enqueue('workout_sets', {
      id: 'set-1',
      workout_id: 'w-1',
      weight: 90,
      reps: 6,
      updated_at: '2026-12-18T10:00:05.000Z',
    });
    storage.enqueue('workouts', {
      id: 'w-1',
      user_id: 'u-1',
      title: 'Груди',
      updated_at: '2026-12-18T10:00:00.000Z',
    });

    const result = await engine.runSyncCycle(1_700_000_000_000);
    expect(result.status).toBe('synced');
    expect(result.pushedCount).toBe(2);
    expect(result.pendingCount).toBe(0);
    expect(transport.pushedOrder.map((x) => x.table)).toEqual([
      'workouts',
      'workout_sets',
    ]);
  });

  it('retains items in queue and schedules exponential backoff when offline', async () => {
    const storage = new InMemorySyncStorage();
    const transport = new MockRemoteTransport();
    transport.shouldFailNetwork = true;
    const engine = new SyncEngine(storage, transport);

    storage.enqueue('workouts', {
      id: 'w-offline',
      user_id: 'u-1',
      updated_at: '2026-12-18T11:00:00.000Z',
    });

    const now = 1_700_000_000_000;
    const res1 = await engine.runSyncCycle(now);
    expect(res1.status).toBe('offline_queued');
    expect(res1.pendingCount).toBe(1);

    const queued = (await storage.getPendingQueueItems())[0];
    expect(queued.attempts).toBe(1);
    expect(queued.nextRetryAt).toBe(now + 2000);

    // Once network recovers after retry window, item syncs cleanly
    transport.shouldFailNetwork = false;
    const res2 = await engine.runSyncCycle(now + 2500);
    expect(res2.status).toBe('synced');
    expect(res2.pushedCount).toBe(1);
    expect(res2.pendingCount).toBe(0);
  });

  it('resolves conflicts using Last-Write-Wins (updated_at)', async () => {
    const storage = new InMemorySyncStorage();
    const transport = new MockRemoteTransport();
    const engine = new SyncEngine(storage, transport);

    // Local has two sets: set-older (older than server) and set-newer (newer than server)
    await storage.applyRemoteRecord('workout_sets', {
      id: 'set-older',
      weight: 80,
      reps: 8,
      updated_at: '2026-12-18T10:00:00.000Z',
    });
    await storage.applyRemoteRecord('workout_sets', {
      id: 'set-newer',
      weight: 95,
      reps: 5,
      updated_at: '2026-12-18T12:00:00.000Z',
    });

    transport.remoteTables.workout_sets.set('set-older', {
      id: 'set-older',
      weight: 85,
      reps: 8,
      updated_at: '2026-12-18T11:00:00.000Z',
    });
    transport.remoteTables.workout_sets.set('set-newer', {
      id: 'set-newer',
      weight: 90,
      reps: 5,
      updated_at: '2026-12-18T10:30:00.000Z',
    });

    const result = await engine.runSyncCycle();
    expect(result.status).toBe('synced');
    expect(result.conflictsResolved).toBe(2);

    const resolvedOlder = await storage.getRecordById(
      'workout_sets',
      'set-older'
    );
    const resolvedNewer = await storage.getRecordById(
      'workout_sets',
      'set-newer'
    );

    expect(resolvedOlder?.weight).toBe(85); // Server won
    expect(resolvedNewer?.weight).toBe(95); // Local won
  });

  it('preserves local records on session expiry and syncs after re-authentication', async () => {
    const storage = new InMemorySyncStorage();
    const transport = new MockRemoteTransport();
    transport.authenticated = false;
    const engine = new SyncEngine(storage, transport);

    storage.enqueue('workouts', {
      id: 'w-local',
      user_id: 'offline-temp',
      updated_at: '2026-12-18T14:00:00.000Z',
    });

    const blocked = await engine.runSyncCycle();
    expect(blocked.status).toBe('auth_required');
    expect(blocked.pendingCount).toBe(1);

    transport.authenticated = true;
    const restored = await engine.onSessionRestored('real-user-uuid');
    expect(restored.status).toBe('synced');
    expect(
      transport.remoteTables.workouts.get('w-local')?.user_id
    ).toBe('real-user-uuid');
  });

  it('detects corrupted local DB and recovers by re-downloading server data', async () => {
    const storage = new InMemorySyncStorage();
    storage.healthy = false;
    const transport = new MockRemoteTransport();
    transport.remoteTables.workouts.set('w-cloud', {
      id: 'w-cloud',
      user_id: 'u-1',
      title: 'Відновлене тренування',
      updated_at: '2026-12-18T15:00:00.000Z',
    });

    const engine = new SyncEngine(storage, transport);
    const broken = await engine.runSyncCycle();
    expect(broken.status).toBe('corrupted');

    const recovered = await engine.recoverCorruptedDatabase();
    expect(recovered.status).toBe('synced');
    expect(recovered.pulledCount).toBe(1);
    expect((await storage.getRecordById('workouts', 'w-cloud'))?.title).toBe(
      'Відновлене тренування'
    );
  });
});
