import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SyncCycleResult } from '../sync/types';

interface SyncStatusBannerProps {
  pendingCount: number;
  syncing: boolean;
  lastResult: SyncCycleResult | null;
  onSyncPress: () => void;
  onRecoverPress: () => void;
}

export function SyncStatusBanner({
  pendingCount,
  syncing,
  lastResult,
  onSyncPress,
  onRecoverPress,
}: SyncStatusBannerProps) {
  if (lastResult?.status === 'corrupted') {
    return (
      <View style={[styles.banner, styles.corrupted]}>
        <View style={styles.textBlock}>
          <Text style={styles.titleCorrupted}>Базу даних пошкоджено</Text>
          <Text style={styles.sub}>
            Завантажте актуальні тренування повторно із сервера
          </Text>
        </View>
        <Pressable style={styles.actionDanger} onPress={onRecoverPress}>
          <Text style={styles.actionText}>Відновити</Text>
        </Pressable>
      </View>
    );
  }

  const isUnsynced = pendingCount > 0;

  return (
    <View style={[styles.banner, isUnsynced ? styles.unsynced : styles.synced]}>
      <View style={styles.textBlock}>
        <Text style={styles.title}>
          {syncing
            ? 'Синхронізація...'
            : isUnsynced
            ? `Не синхронізовано (${pendingCount} у черзі)`
            : 'Усі записи синхронізовано'}
        </Text>
        <Text style={styles.sub}>
          {lastResult?.status === 'auth_required'
            ? 'Увійдіть у Профілі — локальні записи збережено'
            : 'Offline-first SQLite активна'}
        </Text>
      </View>

      <Pressable
        style={styles.actionButton}
        onPress={onSyncPress}
        disabled={syncing}
      >
        <Text style={styles.actionText}>{syncing ? '...' : 'Синхр.'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
  },
  synced: {
    backgroundColor: '#062c22',
    borderColor: '#10b981',
  },
  unsynced: {
    backgroundColor: '#2e1f05',
    borderColor: '#f59e0b',
  },
  corrupted: {
    backgroundColor: '#3b0a14',
    borderColor: '#f43f5e',
  },
  textBlock: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    color: '#f8fafc',
    fontWeight: '700',
    fontSize: 14,
  },
  titleCorrupted: {
    color: '#fecdd3',
    fontWeight: '700',
    fontSize: 14,
  },
  sub: {
    color: '#cbd5e1',
    fontSize: 12,
    marginTop: 2,
  },
  actionButton: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionDanger: {
    backgroundColor: '#e11d48',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
});
