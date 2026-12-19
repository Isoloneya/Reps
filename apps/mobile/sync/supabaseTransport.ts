import { getMobileSupabaseClient } from './supabaseClient';
import {
  SessionExpiredError,
  type RemoteSyncTransport,
  type SyncableRecord,
  type SyncEntityTable,
} from './types';

export class SupabaseSyncTransport implements RemoteSyncTransport {
  async isAuthenticated(): Promise<boolean> {
    const client = getMobileSupabaseClient();
    if (!client) return false;
    const { data } = await client.auth.getSession();
    return Boolean(data.session?.access_token);
  }

  async upsertRecord(
    table: SyncEntityTable,
    record: SyncableRecord
  ): Promise<void> {
    const client = getMobileSupabaseClient();
    if (!client) {
      throw new Error('Supabase не налаштовано (режим офлайн)');
    }

    // Strip local-only SQLite flags before sending to PostgreSQL
    const cleanPayload = { ...record };
    delete cleanPayload.is_synced;

    if (table === 'exercises' && cleanPayload.is_custom === false) {
      // AC-12: Користувач не редагує загальний каталог вправ
      return;
    }

    const { error } = await client
      .from(table)
      .upsert(cleanPayload, { onConflict: 'id' });

    if (error) {
      if (
        error.code === 'PGRST301' ||
        error.message.toLowerCase().includes('jwt')
      ) {
        throw new SessionExpiredError();
      }
      throw new Error(error.message);
    }
  }

  async fetchChangesSince(
    table: SyncEntityTable,
    sinceIso: string | null
  ): Promise<SyncableRecord[]> {
    const client = getMobileSupabaseClient();
    if (!client) {
      throw new Error('Supabase не налаштовано (режим офлайн)');
    }

    let query = client
      .from(table)
      .select('*')
      .order('updated_at', { ascending: true });

    if (sinceIso) {
      query = query.gt('updated_at', sinceIso);
    }

    const { data, error } = await query;
    if (error) {
      if (
        error.code === 'PGRST301' ||
        error.message.toLowerCase().includes('jwt')
      ) {
        throw new SessionExpiredError();
      }
      throw new Error(error.message);
    }

    return (data ?? []) as SyncableRecord[];
  }
}
