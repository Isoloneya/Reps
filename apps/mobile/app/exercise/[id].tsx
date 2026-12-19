import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  buildExerciseProgressSeries,
  computePersonalRecords,
  MUSCLE_GROUP_LABELS,
} from '@reps/shared';
import { useMobileData } from '../../sync/mobileSessionContext';

export default function MobileExerciseProgressScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const { exercises, workouts, workoutSets } = useMobileData();

  const exercise = exercises.find((e) => e.id === params.id);
  if (!exercise) {
    return (
      <View style={styles.screen}>
        <Text style={{ color: '#94a3b8', padding: 20 }}>Вправу не знайдено</Text>
      </View>
    );
  }

  const pr = computePersonalRecords(exercise.id, workoutSets);
  const series = buildExerciseProgressSeries(
    exercise.id,
    workouts,
    workoutSets
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{exercise.name}</Text>
      <Text style={styles.group}>
        {MUSCLE_GROUP_LABELS[exercise.muscle_group]}
      </Text>

      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Макс. вага</Text>
          <Text style={styles.kpiValue}>
            {pr.maxWeight} {exercise.weight_unit}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Орієнтовний 1ПМ</Text>
          <Text style={styles.kpiValue}>
            {pr.maxEstimated1RM} {exercise.weight_unit}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Динаміка за тренуваннями</Text>
      {series.length === 0 ? (
        <Text style={styles.empty}>Ще немає завершених робочих підходів.</Text>
      ) : (
        [...series].reverse().map((pt) => (
          <View key={pt.workoutId} style={styles.sessionRow}>
            <View>
              <Text style={styles.date}>{pt.date}</Text>
              <Text style={styles.meta}>
                Макс: {pt.maxWeight} {exercise.weight_unit} • 1ПМ:{' '}
                {pt.bestEstimated1RM} {exercise.weight_unit}
              </Text>
            </View>
            {pt.isWeightRecord && (
              <View style={styles.prBadge}>
                <Text style={styles.prBadgeText}>PR</Text>
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 32 },
  title: { color: '#ffffff', fontSize: 22, fontWeight: '800' },
  group: { color: '#818cf8', fontSize: 13, marginTop: 4, marginBottom: 16 },
  kpiGrid: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  kpiCard: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  kpiLabel: { color: '#94a3b8', fontSize: 12 },
  kpiValue: { color: '#ffffff', fontSize: 20, fontWeight: '800', marginTop: 4 },
  sectionTitle: {
    color: '#e2e8f0',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  empty: { color: '#64748b', fontSize: 14 },
  sessionRow: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: { color: '#f8fafc', fontWeight: '700', fontSize: 14 },
  meta: { color: '#94a3b8', fontSize: 12, marginTop: 3 },
  prBadge: {
    backgroundColor: '#451a03',
    borderColor: '#f59e0b',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  prBadgeText: { color: '#fbbf24', fontWeight: '800', fontSize: 11 },
});
