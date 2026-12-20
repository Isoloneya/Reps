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
  const { exercises, templates, createTemplate, deleteTemplate } =
    useMobileData();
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
    setName('');
    setSelectedIds([]);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {templates.length > 0 && (
        <View style={styles.existingSection}>
          <Text style={styles.sectionHeader}>Збережені шаблони</Text>
          {templates.map((tpl) => (
            <View key={tpl.id} style={styles.tplCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.tplTitle}>{tpl.name}</Text>
                <Text style={styles.tplSub}>Вправ: {tpl.items.length}</Text>
              </View>
              <Pressable
                style={styles.startBtn}
                onPress={() =>
                  router.push({
                    pathname: '/workout/active',
                    params: { templateId: tpl.id },
                  })
                }
              >
                <Text style={styles.startText}>Старт</Text>
              </Pressable>
              <Pressable
                style={styles.delBtn}
                onPress={() => void deleteTemplate(tpl.id)}
              >
                <Text style={styles.delText}>✕</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.sectionHeader}>Створити новий шаблон</Text>
      <Text style={styles.label}>Назва шаблону (2–60 символів)</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Назва шаблону"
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
  existingSection: { marginBottom: 22 },
  sectionHeader: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 10,
  },
  tplCard: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 13,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tplTitle: { color: '#f8fafc', fontSize: 15, fontWeight: '700' },
  tplSub: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  startBtn: {
    backgroundColor: '#10b981',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  startText: { color: '#022c22', fontWeight: '800', fontSize: 13 },
  delBtn: {
    backgroundColor: '#3b0a14',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  delText: { color: '#fda4af', fontWeight: '800', fontSize: 13 },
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
