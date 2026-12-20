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
  MUSCLE_GROUP_LABELS,
  muscleGroupValues,
  type MuscleGroup,
} from '@reps/shared';
import { useMobileData } from '../../sync/mobileSessionContext';

export default function PickExerciseScreen() {
  const router = useRouter();
  const { exercises, setPickedExerciseId } = useMobileData();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<MuscleGroup | 'all'>('all');

  const filtered = exercises.filter((ex) => {
    const matchGroup = group === 'all' || ex.muscle_group === group;
    const matchText =
      !query.trim() ||
      ex.name.toLowerCase().includes(query.trim().toLowerCase());
    return matchGroup && matchText;
  });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Пошук вправи за назвою"
        placeholderTextColor="#64748b"
        style={styles.searchInput}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsRow}
      >
        <Pressable
          onPress={() => setGroup('all')}
          style={[styles.chip, group === 'all' ? styles.chipActive : null]}
        >
          <Text style={styles.chipText}>Усі</Text>
        </Pressable>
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

      {filtered.map((ex) => (
        <Pressable
          key={ex.id}
          style={styles.row}
          onPress={() => {
            setPickedExerciseId(ex.id);
            router.back();
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{ex.name}</Text>
            <Text style={styles.meta}>
              {MUSCLE_GROUP_LABELS[ex.muscle_group]} • {ex.weight_unit}
            </Text>
          </View>
          <Text style={styles.choose}>Обрати →</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 32 },
  searchInput: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 12,
    color: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  chipsRow: { marginVertical: 12 },
  chip: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    marginRight: 6,
  },
  chipActive: { backgroundColor: '#4f46e5' },
  chipText: { color: '#f8fafc', fontSize: 12, fontWeight: '600' },
  row: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  meta: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  choose: { color: '#818cf8', fontSize: 13, fontWeight: '700' },
});
