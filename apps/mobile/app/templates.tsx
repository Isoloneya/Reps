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
import { templateInputSchema } from '@reps/shared';
import { useMobileData } from '../sync/mobileSessionContext';

export default function MobileTemplatesScreen() {
  const router = useRouter();
  const { exercises, createTemplate } = useMobileData();
  const [name, setName] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  function toggleExercise(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSave() {
    setError(null);
    const parsed = templateInputSchema.safeParse({
      name,
      exercises: selectedIds.map((id, idx) => ({
        exercise_id: id,
        position: idx + 1,
        target_sets: 3,
      })),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Перевірте поля шаблону');
      return;
    }

    await createTemplate(parsed.data);
    router.back();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Назва шаблону (2–60 символів)</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Наприклад: День А — База"
        placeholderTextColor="#64748b"
        style={styles.input}
      />

      <Text style={styles.label}>Оберіть вправи (по 3 робочі підходи):</Text>
      {exercises.map((ex) => {
        const active = selectedIds.includes(ex.id);
        return (
          <Pressable
            key={ex.id}
            onPress={() => toggleExercise(ex.id)}
            style={[styles.exRow, active ? styles.exRowActive : null]}
          >
            <Text style={styles.exName}>{ex.name}</Text>
            <Text style={styles.exCheck}>{active ? '✓ Обрано' : '+'}</Text>
          </Pressable>
        );
      })}

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable style={styles.saveBtn} onPress={handleSave}>
        <Text style={styles.saveText}>Зберегти шаблон</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 40 },
  label: { color: '#cbd5e1', fontSize: 13, fontWeight: '600', marginBottom: 8 },
  input: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 12,
    color: '#ffffff',
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
  },
  exRow: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  exRowActive: {
    borderColor: '#6366f1',
    backgroundColor: '#1e1b4b',
  },
  exName: { color: '#f8fafc', fontSize: 14, fontWeight: '600' },
  exCheck: { color: '#818cf8', fontSize: 13, fontWeight: '700' },
  error: { color: '#fda4af', fontSize: 13, marginVertical: 8 },
  saveBtn: {
    marginTop: 14,
    backgroundColor: '#4f46e5',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveText: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
});
