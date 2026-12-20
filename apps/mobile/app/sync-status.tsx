import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMobileData } from '../sync/mobileSessionContext';

const TABLE_LABELS: Record<string, string> = {
  exercises: 'Власна вправа',
  templates: 'Шаблон тренування',
  template_exercises: 'Елемент шаблону',
  workouts: 'Тренування',
  workout_sets: 'Підхід',
};

export default function SyncStatusScreen() {
  const {
    pendingQueueItems,
    lastSyncResult,
    syncing,
    triggerSync,
    recoverDatabase,
  } = useMobileData();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.summaryCard}>
        <Text style={styles.title}>Черга локальної синхронізації</Text>
        <Text style={styles.meta}>
          Очікують відправки: {pendingQueueItems.length}
        </Text>
        <Text style={styles.meta}>
          Остання відмітка часу:{' '}
          {lastSyncResult?.lastSyncAt
            ? new Date(lastSyncResult.lastSyncAt).toLocaleString('uk-UA')
            : 'ще не виконувалась'}
        </Text>
        {lastSyncResult?.errorMessage && (
          <Text style={styles.errorText}>{lastSyncResult.errorMessage}</Text>
        )}

        <View style={styles.actions}>
          <Pressable
            style={styles.primaryBtn}
            onPress={triggerSync}
            disabled={syncing}
          >
            <Text style={styles.primaryText}>
              {syncing ? 'Синхронізація...' : 'Відправити зміни зараз'}
            </Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={recoverDatabase}>
            <Text style={styles.secondaryText}>
              Повторно завантажити базу із сервера
            </Text>
          </Pressable>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Записи в черзі</Text>
      {pendingQueueItems.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            Черга порожня — усі локальні записи синхронізовано.
          </Text>
        </View>
      ) : (
        pendingQueueItems.map((item) => (
          <View key={item.queueId} style={styles.queueRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.queueType}>
                {TABLE_LABELS[item.entityTable] ?? item.entityTable}
              </Text>
              <Text style={styles.queueMeta}>
                Оновлено: {new Date(item.createdAt).toLocaleTimeString('uk-UA')} •
                Спроб: {item.attempts}
              </Text>
              {item.lastError && (
                <Text style={styles.queueError}>{item.lastError}</Text>
              )}
            </View>
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingText}>У черзі</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 36 },
  summaryCard: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  title: { color: '#ffffff', fontSize: 18, fontWeight: '800', marginBottom: 6 },
  meta: { color: '#cbd5e1', fontSize: 13, marginTop: 3 },
  errorText: { color: '#fbbf24', fontSize: 12, marginTop: 8 },
  actions: { marginTop: 14, gap: 8 },
  primaryBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  secondaryBtn: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: { color: '#e2e8f0', fontWeight: '600', fontSize: 13 },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
  },
  emptyText: { color: '#94a3b8', fontSize: 13, textAlign: 'center' },
  queueRow: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  queueType: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  queueMeta: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  queueError: { color: '#fda4af', fontSize: 11, marginTop: 4 },
  pendingBadge: {
    backgroundColor: '#451a03',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  pendingText: { color: '#fbbf24', fontSize: 11, fontWeight: '700' },
});
