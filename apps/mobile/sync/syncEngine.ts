import { resolveLastWriteWins } from '@reps/shared';
import {
  SessionExpiredError,
  SYNC_ENTITY_ORDER,
  type LocalSyncStorage,
  type RemoteSyncTransport,
  type SyncCycleResult,
  type SyncEntityTable,
  type SyncQueueItem,
} from './types';

const BASE_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 300_000; // 5 minutes

/**
 * AC-06: Зростаюча затримка повтору (exponential backoff) при невдалій відправці.
 */
export function computeRetryBackoffMs(attempts: number): number {
  const safeAttempt = Math.max(1, attempts);
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, safeAttempt - 1));
}

function sortQueueByEntityOrder(items: SyncQueueItem[]): SyncQueueItem[] {
  const rank = new Map<SyncEntityTable, number>(
    SYNC_ENTITY_ORDER.map((table, idx) => [table, idx])
  );
  return [...items].sort((a, b) => {
    const rankDiff =
      (rank.get(a.entityTable) ?? 99) - (rank.get(b.entityTable) ?? 99);
    if (rankDiff !== 0) return rankDiff;
    return Date.parse(a.createdAt) - Date.parse(b.createdAt);
  });
}

export class SyncEngine {
  constructor(
    private readonly storage: LocalSyncStorage,
    private readonly transport: RemoteSyncTransport
  ) {}

  /**
   * Повний цикл синхронізації: перевірка цілісності SQLite -> відправка черги (upsert) -> отримання змін із LWW.
   */
  async runSyncCycle(nowMs = Date.now()): Promise<SyncCycleResult> {
    // AC-13: Перевірка пошкодження локальної бази даних
    const healthy = await this.storage.checkIntegrity();
    if (!healthy) {
      return {
        status: 'corrupted',
        pushedCount: 0,
        pulledCount: 0,
        pendingCount: 0,
        conflictsResolved: 0,
        lastSyncAt: null,
        errorMessage:
          'Виявлено пошкодження локальної бази даних. Рекомендується повторне завантаження даних із сервера.',
      };
    }

    const allQueue = await this.storage.getPendingQueueItems();
    const lastWatermark = await this.storage.getLastSyncWatermark();

    // AC-13: Закінчення сесії — локальні записи зберігаються в черзі до повторного входу
    const authed = await this.transport.isAuthenticated();
    if (!authed) {
      return {
        status: 'auth_required',
        pushedCount: 0,
        pulledCount: 0,
        pendingCount: allQueue.length,
        conflictsResolved: 0,
        lastSyncAt: lastWatermark,
        errorMessage: 'Потрібен повторний вхід. Локальні записи збережено.',
      };
    }

    const dueItems = sortQueueByEntityOrder(
      allQueue.filter((item) => item.nextRetryAt <= nowMs)
    );

    let pushedCount = 0;
    let firstError: string | null = null;

    // 1. Push local changes via idempotent upsert
    for (const item of dueItems) {
      try {
        await this.transport.upsertRecord(item.entityTable, item.payload);
        await this.storage.removeQueueItem(
          item.queueId,
          item.entityTable,
          item.recordId
        );
        pushedCount += 1;
      } catch (err) {
        if (err instanceof SessionExpiredError) {
          const remaining = await this.storage.getPendingQueueItems();
          return {
            status: 'auth_required',
            pushedCount,
            pulledCount: 0,
            pendingCount: remaining.length,
            conflictsResolved: 0,
            lastSyncAt: lastWatermark,
            errorMessage: err.message,
          };
        }

        const nextAttempts = item.attempts + 1;
        const delayMs = computeRetryBackoffMs(nextAttempts);
        const message =
          err instanceof Error ? err.message : 'Помилка мережі під час синхронізації';
        if (!firstError) firstError = message;

        await this.storage.markQueueItemFailed(
          item.queueId,
          nextAttempts,
          nowMs + delayMs,
          message
        );
      }
    }

    if (firstError) {
      const remaining = await this.storage.getPendingQueueItems();
      return {
        status: 'offline_queued',
        pushedCount,
        pulledCount: 0,
        pendingCount: remaining.length,
        conflictsResolved: 0,
        lastSyncAt: lastWatermark,
        errorMessage: firstError,
      };
    }

    // 2. Pull server changes updated after watermark & resolve conflicts via Last-Write-Wins (AC-02, AC-13)
    let pulledCount = 0;
    let conflictsResolved = 0;
    let maxObservedTimestamp = lastWatermark;

    try {
      for (const table of SYNC_ENTITY_ORDER) {
        const remoteRows = await this.transport.fetchChangesSince(
          table,
          lastWatermark
        );

        for (const remoteRow of remoteRows) {
          const localRow = await this.storage.getRecordById(
            table,
            remoteRow.id
          );

          if (!localRow) {
            await this.storage.applyRemoteRecord(table, remoteRow);
            pulledCount += 1;
          } else {
            const decision = resolveLastWriteWins(localRow, remoteRow);
            if (localRow.updated_at !== remoteRow.updated_at) {
              conflictsResolved += 1;
            }
            if (decision.winner === 'remote') {
              await this.storage.applyRemoteRecord(table, remoteRow);
              pulledCount += 1;
            }
          }

          if (
            !maxObservedTimestamp ||
            Date.parse(remoteRow.updated_at) > Date.parse(maxObservedTimestamp)
          ) {
            maxObservedTimestamp = remoteRow.updated_at;
          }
        }
      }
    } catch (err) {
      const remaining = await this.storage.getPendingQueueItems();
      return {
        status: 'offline_queued',
        pushedCount,
        pulledCount,
        pendingCount: remaining.length,
        conflictsResolved,
        lastSyncAt: lastWatermark,
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Не вдалося отримати оновлення із сервера',
      };
    }

    const nextWatermark = maxObservedTimestamp ?? new Date(nowMs).toISOString();
    await this.storage.setLastSyncWatermark(nextWatermark);
    const remaining = await this.storage.getPendingQueueItems();

    return {
      status: remaining.length > 0 ? 'offline_queued' : 'synced',
      pushedCount,
      pulledCount,
      pendingCount: remaining.length,
      conflictsResolved,
      lastSyncAt: nextWatermark,
      errorMessage: null,
    };
  }

  /**
   * AC-13: Повторне завантаження даних із сервера після пошкодження локальної бази.
   */
  async recoverCorruptedDatabase(): Promise<SyncCycleResult> {
    await this.storage.resetDatabase();
    return this.runSyncCycle();
  }

  /**
   * AC-13: Після повторного входу прив'язує локально створені тренування до користувача й запускає синхронізацію.
   */
  async onSessionRestored(userId: string): Promise<SyncCycleResult> {
    await this.storage.reassignLocalUserRecords(userId);
    return this.runSyncCycle();
  }
}
