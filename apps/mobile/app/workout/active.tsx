import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getPreviousExerciseSets } from '@reps/shared';
import { RestTimerBar } from '../../components/RestTimerBar';
import {
  SetInputRow,
  validateMobileSet,
  type MobileDraftSet,
} from '../../components/SetInputRow';
import { useMobileData } from '../../sync/mobileSessionContext';

interface ExerciseSessionBlock {
  exerciseId: string;
  rows: MobileDraftSet[];
}

export default function ActiveWorkoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ templateId?: string }>();
  const {
    exercises,
    templates,
    workouts,
    workoutSets,
    startWorkoutSession,
    recordWorkoutSet,
    completeWorkoutSession,
  } = useMobileData();

  const initializedRef = useRef(false);
  const [workoutId, setWorkoutId] = useState<string | null>(null);
  const [title, setTitle] = useState('Силове тренування');
  const [blocks, setBlocks] = useState<ExerciseSessionBlock[]>([]);
  const [showPicker, setShowPicker] = useState(false);

  const [restSec, setRestSec] = useState(90);
  const [restRunning, setRestRunning] = useState(false);

  useEffect(() => {
    if (!restRunning) return;
    const timer = setInterval(() => {
      setRestSec((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [restRunning]);

  function createBlockFromHistory(
    exerciseId: string,
    targetSets: number
  ): ExerciseSessionBlock {
    const prev = getPreviousExerciseSets(exerciseId, workouts, workoutSets);
    const rows: MobileDraftSet[] = [];
    for (let i = 0; i < targetSets; i++) {
      const ref = prev[i] ?? prev[prev.length - 1];
      rows.push({
        id: `${exerciseId}-${i}-${Date.now()}`,
        position: i + 1,
        weightText: ref ? String(ref.weight) : '60',
        repsText: ref ? String(ref.reps) : '8',
        kind: ref ? ref.kind : 'working',
        note: '',
        isCompleted: false,
        previousHint: ref ? `${ref.weight} кг × ${ref.reps}` : null,
      });
    }
    return { exerciseId, rows };
  }

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    (async () => {
      const tpl = params.templateId
        ? templates.find((t) => t.id === params.templateId)
        : undefined;

      const sessionTitle = tpl ? tpl.name : 'Силове тренування';
      setTitle(sessionTitle);
      const created = await startWorkoutSession(
        sessionTitle,
        tpl ? tpl.id : null
      );
      setWorkoutId(created.id);

      if (tpl) {
        const initialBlocks = tpl.items.map((item) =>
          createBlockFromHistory(item.exercise_id, item.target_sets)
        );
        setBlocks(initialBlocks);
      } else if (exercises[0]) {
        setBlocks([createBlockFromHistory(exercises[0].id, 3)]);
      }
    })();
  });

  async function handleToggleComplete(
    exerciseId: string,
    row: MobileDraftSet
  ) {
    if (!workoutId) return;
    const err = validateMobileSet(row.weightText, row.repsText);
    if (err) return;

    const nextCompleted = !row.isCompleted;
    const saved = await recordWorkoutSet({
      id: row.id.length === 36 ? row.id : undefined,
      workoutId,
      exerciseId,
      position: row.position,
      input: {
        weight: Number(row.weightText.replace(',', '.')),
        reps: Number(row.repsText),
        kind: row.kind,
        note: row.note || null,
        is_completed: nextCompleted,
      },
    });

    setBlocks((prev) =>
      prev.map((b) =>
        b.exerciseId !== exerciseId
          ? b
          : {
              ...b,
              rows: b.rows.map((r) =>
                r.position === row.position
                  ? { ...r, id: saved.id, isCompleted: nextCompleted }
                  : r
              ),
            }
      )
    );

    if (nextCompleted) {
      setRestSec(90);
      setRestRunning(true);
    }
  }

  async function handleFinish() {
    if (!workoutId) return;
    await completeWorkoutSession(workoutId);
    router.replace('/(tabs)/history');
  }

  const exerciseMap = new Map(exercises.map((e) => [e.id, e]));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerBar}>
        <Text style={styles.workoutTitle}>{title}</Text>
        <Pressable style={styles.finishBtn} onPress={handleFinish}>
          <Text style={styles.finishText}>Завершити</Text>
        </Pressable>
      </View>

      <RestTimerBar
        seconds={restSec}
        running={restRunning}
        onStartPreset={(sec) => {
          setRestSec(sec);
          setRestRunning(true);
        }}
        onToggle={() => setRestRunning((r) => !r)}
      />

      {blocks.map((block) => {
        const ex = exerciseMap.get(block.exerciseId);
        return (
          <View key={block.exerciseId} style={styles.exerciseBlock}>
            <Text style={styles.exTitle}>{ex?.name ?? 'Вправа'}</Text>

            {block.rows.map((row) => (
              <SetInputRow
                key={`${block.exerciseId}-${row.position}`}
                row={row}
                onChangeWeight={(txt) =>
                  setBlocks((prev) =>
                    prev.map((b) =>
                      b.exerciseId !== block.exerciseId
                        ? b
                        : {
                            ...b,
                            rows: b.rows.map((r) =>
                              r.position === row.position
                                ? { ...r, weightText: txt }
                                : r
                            ),
                          }
                    )
                  )
                }
                onChangeReps={(txt) =>
                  setBlocks((prev) =>
                    prev.map((b) =>
                      b.exerciseId !== block.exerciseId
                        ? b
                        : {
                            ...b,
                            rows: b.rows.map((r) =>
                              r.position === row.position
                                ? { ...r, repsText: txt }
                                : r
                            ),
                          }
                    )
                  )
                }
                onToggleKind={() =>
                  setBlocks((prev) =>
                    prev.map((b) =>
                      b.exerciseId !== block.exerciseId
                        ? b
                        : {
                            ...b,
                            rows: b.rows.map((r) =>
                              r.position === row.position
                                ? {
                                    ...r,
                                    kind:
                                      r.kind === 'working'
                                        ? 'warmup'
                                        : 'working',
                                  }
                                : r
                            ),
                          }
                    )
                  )
                }
                onToggleCompleted={() =>
                  handleToggleComplete(block.exerciseId, row)
                }
              />
            ))}

            <Pressable
              style={styles.addSetBtn}
              onPress={() =>
                setBlocks((prev) =>
                  prev.map((b) => {
                    if (b.exerciseId !== block.exerciseId) return b;
                    const last = b.rows[b.rows.length - 1];
                    return {
                      ...b,
                      rows: [
                        ...b.rows,
                        {
                          id: `${b.exerciseId}-${b.rows.length + 1}-${Date.now()}`,
                          position: b.rows.length + 1,
                          weightText: last?.weightText ?? '60',
                          repsText: last?.repsText ?? '8',
                          kind: 'working',
                          note: '',
                          isCompleted: false,
                          previousHint: last?.previousHint ?? null,
                        },
                      ],
                    };
                  })
                )
              }
            >
              <Text style={styles.addSetText}>+ Додати підхід</Text>
            </Pressable>
          </View>
        );
      })}

      <Pressable
        style={styles.pickExBtn}
        onPress={() => setShowPicker((v) => !v)}
      >
        <Text style={styles.pickExText}>
          {showPicker ? 'Сховати каталог вправ' : '+ Обрати ще вправу'}
        </Text>
      </Pressable>

      {showPicker && (
        <View style={styles.pickerList}>
          {exercises.map((ex) => (
            <Pressable
              key={ex.id}
              style={styles.pickerItem}
              onPress={() => {
                if (!blocks.some((b) => b.exerciseId === ex.id)) {
                  setBlocks((prev) => [
                    ...prev,
                    createBlockFromHistory(ex.id, 3),
                  ]);
                }
                setShowPicker(false);
              }}
            >
              <Text style={{ color: '#f8fafc', fontWeight: '600' }}>
                {ex.name}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 48 },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  workoutTitle: { color: '#ffffff', fontSize: 20, fontWeight: '800', flex: 1 },
  finishBtn: {
    backgroundColor: '#10b981',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  finishText: { color: '#022c22', fontWeight: '800', fontSize: 14 },
  exerciseBlock: {
    backgroundColor: '#0b1120',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  exTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
  },
  addSetBtn: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  addSetText: { color: '#c7d2fe', fontWeight: '700', fontSize: 13 },
  pickExBtn: {
    borderColor: '#4f46e5',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  pickExText: { color: '#818cf8', fontWeight: '700', fontSize: 15 },
  pickerList: {
    marginTop: 10,
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 8,
  },
  pickerItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomColor: '#1e293b',
    borderBottomWidth: 1,
  },
});
