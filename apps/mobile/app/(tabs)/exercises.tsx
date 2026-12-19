import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  computePersonalRecords,
  exerciseInputSchema,
  MUSCLE_GROUP_LABELS,
  muscleGroupValues,
  type MuscleGroup,
} from '@reps/shared';
import { useMobileData } from '../../sync/mobileSessionContext';

export default function ExercisesTab() {
  const router = useRouter();
  const { exercises, workoutSets, createExercise } = useMobileData();
  const [name, setName] = useState('');
  const [group, setGroup] = useState<MuscleGroup>('chest');
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    setError(null);
    const parsed = exerciseInputSchema.safeParse({
      name,
      muscle_group: group,
      weight_unit: 'kg',
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Некоректна назва');
      return;
    }
    await createExercise(parsed.data);
    setName('');
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.formCard}>
        <Text style={styles.formTitle}>Нова власна вправа</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Назва вправи (2–60 символів)"
          placeholderTextColor="#64748b"
          style={styles.input}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginVertical: 8 }}
        >
          {muscleGroupValues.map((mg) => (
            <Pressable
              key={mg}
              onPress={() => setGroup(mg)}
              style={[styles.chip, group === mg ? styles.chipActive : null]}
            >
              <Text style={styles.chipText}>{MUSCLE_GROUP_LABELS[mg]}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <Pressable style={styles.addBtn} onPress={handleCreate}>
          <Text style={styles.addBtnText}>+ Додати вправу</Text>
        </Pressable>
      </View>

      {exercises.map((ex) => {
        const pr = computePersonalRecords(ex.id, workoutSets);
        return (
          <Pressable
            key={ex.id}
            style={styles.exerciseRow}
            onPress={() => router.push(`/exercise/${ex.id}`)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.exName}>{ex.name}</Text>
              <Text style={styles.exMeta}>
                {MUSCLE_GROUP_LABELS[ex.muscle_group]}
                {ex.is_custom ? ' • Власна' : ''}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.prText}>
                {pr.maxWeight > 0 ? `PR: ${pr.maxWeight} кг` : 'Деталі →'}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 32 },
  formCard: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  formTitle: { color: '#e2e8f0', fontSize: 14, fontWeight: '700', marginBottom: 8 },
  input: {
    backgroundColor: '#020617',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 12,
    color: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  chip: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginRight: 6,
  },
  chipActive: { backgroundColor: '#4f46e5' },
  chipText: { color: '#f8fafc', fontSize: 12, fontWeight: '600' },
  errorText: { color: '#fda4af', fontSize: 12, marginBottom: 6 },
  addBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  addBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  exerciseRow: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  exName: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  exMeta: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  prText: { color: '#fbbf24', fontSize: 12, fontWeight: '700' },
});
