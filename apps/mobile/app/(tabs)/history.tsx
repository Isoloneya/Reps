import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { calculateWorkoutVolume } from '@reps/shared';
import { useMobileData } from '../../sync/mobileSessionContext';

export default function HistoryTab() {
  const { workouts, workoutSets, deleteWorkoutSession } = useMobileData();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {workouts.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            Історія порожня. Завершіть перше тренування на вкладці «Тренування».
          </Text>
        </View>
      ) : (
        workouts.map((workout) => {
          const sets = workoutSets.filter((s) => s.workout_id === workout.id);
          const volume = calculateWorkoutVolume(sets);
          return (
            <View key={workout.id} style={styles.card}>
              <View style={styles.headerRow}>
                <Text style={styles.title}>{workout.title}</Text>
                <View
                  style={[
                    styles.syncBadge,
                    workout.is_synced ? styles.badgeOk : styles.badgePending,
                  ]}
                >
                  <Text style={styles.badgeText}>
                    {workout.is_synced ? 'Синхронізовано' : 'Не синхронізовано'}
                  </Text>
                </View>
              </View>

              <Text style={styles.dateText}>
                {new Date(workout.started_at).toLocaleString('uk-UA')}
              </Text>

              <View style={styles.statsRow}>
                <Text style={styles.statLabel}>Підходів: {sets.length}</Text>
                <Text style={styles.volumeText}>Об&apos;єм: {volume} кг</Text>
                <Pressable
                  onPress={() => void deleteWorkoutSession(workout.id)}
                  style={styles.deleteBtn}
                >
                  <Text style={styles.deleteText}>Видалити</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 32 },
  empty: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: { color: '#94a3b8', textAlign: 'center', fontSize: 14 },
  card: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { color: '#ffffff', fontSize: 16, fontWeight: '700', flex: 1 },
  syncBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeOk: { backgroundColor: '#064e3b' },
  badgePending: { backgroundColor: '#451a03' },
  badgeText: { color: '#f8fafc', fontSize: 11, fontWeight: '700' },
  dateText: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
  },
  statLabel: { color: '#cbd5e1', fontSize: 13 },
  volumeText: { color: '#34d399', fontSize: 13, fontWeight: '700' },
  deleteBtn: {
    backgroundColor: '#3b0a14',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  deleteText: { color: '#fda4af', fontSize: 11, fontWeight: '700' },
});
