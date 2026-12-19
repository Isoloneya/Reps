export type SyncEntityTable =
  | 'exercises'
  | 'templates'
  | 'template_exercises'
  | 'workouts'
  | 'workout_sets';

export const SYNC_ENTITY_ORDER: SyncEntityTable[] = [
  'exercises',
  'templates',
  'template_exercises',
  'workouts',
  'workout_sets',
];

export interface SyncableRecord {
  id: string;
  updated_at: string;
  deleted_at?: string | null;
  [key: string]: unknown;
}

export interface SyncQueueItem {
  queueId: string;
  entityTable: SyncEntityTable;
  recordId: string;
  payload: SyncableRecord;
  attempts: number;
  nextRetryAt: number;
  lastError: string | null;
  createdAt: string;
}

export interface SyncCycleResult {
  status: 'synced' | 'offline_queued' | 'auth_required' | 'corrupted';
  pushedCount: number;
  pulledCount: number;
  pendingCount: number;
  conflictsResolved: number;
  lastSyncAt: string | null;
  errorMessage: string | null;
}

export interface LocalSyncStorage {
  checkIntegrity(): Promise<boolean>;
  resetDatabase(): Promise<void>;
  getPendingQueueItems(): Promise<SyncQueueItem[]>;
  removeQueueItem(queueId: string, table: SyncEntityTable, recordId: string): Promise<void>;
  markQueueItemFailed(
    queueId: string,
    attempts: number,
    nextRetryAt: number,
    errorMessage: string
  ): Promise<void>;
  getRecordById(table: SyncEntityTable, id: string): Promise<SyncableRecord | null>;
  applyRemoteRecord(table: SyncEntityTable, record: SyncableRecord): Promise<void>;
  getLastSyncWatermark(): Promise<string | null>;
  setLastSyncWatermark(isoTimestamp: string): Promise<void>;
  reassignLocalUserRecords(newUserId: string): Promise<number>;
}

export class SessionExpiredError extends Error {
  constructor(message = 'Сесія закінчилася. Увійдіть повторно.') {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

export interface RemoteSyncTransport {
  isAuthenticated(): Promise<boolean>;
  upsertRecord(table: SyncEntityTable, record: SyncableRecord): Promise<void>;
  fetchChangesSince(
    table: SyncEntityTable,
    sinceIso: string | null
  ): Promise<SyncableRecord[]>;
}
