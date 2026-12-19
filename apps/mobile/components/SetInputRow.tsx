import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { repsSchema, SET_KIND_LABELS, weightSchema, type SetKind } from '@reps/shared';

export interface MobileDraftSet {
  id: string;
  position: number;
  weightText: string;
  repsText: string;
  kind: SetKind;
  note: string;
  isCompleted: boolean;
  previousHint: string | null;
}

export function validateMobileSet(
  weightText: string,
  repsText: string
): string | null {
  const w = Number(weightText.replace(',', '.'));
  const r = Number(repsText);

  if (!weightText.trim() || Number.isNaN(w)) return 'Введіть вагу';
  const wRes = weightSchema.safeParse(w);
  if (!wRes.success) return wRes.error.issues[0]?.message ?? 'Некоректна вага';

  if (!repsText.trim() || Number.isNaN(r)) return 'Введіть повторення';
  const rRes = repsSchema.safeParse(r);
  if (!rRes.success) return rRes.error.issues[0]?.message ?? 'Некоректні повт.';

  return null;
}

interface SetInputRowProps {
  row: MobileDraftSet;
  onChangeWeight: (text: string) => void;
  onChangeReps: (text: string) => void;
  onToggleKind: () => void;
  onToggleCompleted: () => void;
}

export function SetInputRow({
  row,
  onChangeWeight,
  onChangeReps,
  onToggleKind,
  onToggleCompleted,
}: SetInputRowProps) {
  const validationError = validateMobileSet(row.weightText, row.repsText);

  return (
    <View
      style={[
        styles.wrapper,
        validationError
          ? styles.wrapperError
          : row.isCompleted
          ? styles.wrapperCompleted
          : null,
      ]}
    >
      <View style={styles.topMeta}>
        <Pressable style={styles.kindBadge} onPress={onToggleKind}>
          <Text style={styles.kindText}>
            #{row.position} • {SET_KIND_LABELS[row.kind]}
          </Text>
        </Pressable>
        <Text style={styles.prevHint}>
          Минулого разу: {row.previousHint ?? '—'}
        </Text>
      </View>

      {/* AC-03: Оптимізовано для швидкого вводу однією рукою великими полями */}
      <View style={styles.inputsRow}>
        <View style={styles.inputGroup}>
          <Text style={styles.fieldLabel}>Вага (кг)</Text>
          <TextInput
            value={row.weightText}
            onChangeText={onChangeWeight}
            keyboardType="decimal-pad"
            style={[
              styles.largeInput,
              validationError ? styles.inputInvalid : null,
            ]}
            placeholder="0"
            placeholderTextColor="#64748b"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.fieldLabel}>Повторення</Text>
          <TextInput
            value={row.repsText}
            onChangeText={onChangeReps}
            keyboardType="number-pad"
            style={[
              styles.largeInput,
              validationError ? styles.inputInvalid : null,
            ]}
            placeholder="8"
            placeholderTextColor="#64748b"
          />
        </View>

        {/* AC-05: Відмітка виконання блокується до виправлення некоректних значень */}
        <Pressable
          disabled={validationError !== null}
          onPress={onToggleCompleted}
          style={[
            styles.checkBtn,
            validationError
              ? styles.checkBtnDisabled
              : row.isCompleted
              ? styles.checkBtnDone
              : null,
          ]}
        >
          <Text style={styles.checkText}>{row.isCompleted ? '✓' : '○'}</Text>
        </Pressable>
      </View>

      {validationError && (
        <Text style={styles.errorText}>⚠ {validationError}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  wrapperCompleted: {
    borderColor: '#10b981',
    backgroundColor: '#052e23',
  },
  wrapperError: {
    borderColor: '#f43f5e',
    backgroundColor: '#2e0914',
  },
  topMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  kindBadge: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  kindText: {
    color: '#c7d2fe',
    fontSize: 12,
    fontWeight: '700',
  },
  prevHint: {
    color: '#94a3b8',
    fontSize: 12,
  },
  inputsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  inputGroup: {
    flex: 1,
  },
  fieldLabel: {
    color: '#94a3b8',
    fontSize: 11,
    marginBottom: 4,
  },
  largeInput: {
    backgroundColor: '#020617',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 12,
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 12,
  },
  inputInvalid: {
    borderColor: '#f43f5e',
  },
  checkBtn: {
    width: 54,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnDone: {
    backgroundColor: '#10b981',
  },
  checkBtnDisabled: {
    backgroundColor: '#334155',
    opacity: 0.45,
  },
  checkText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
  },
  errorText: {
    color: '#fda4af',
    fontSize: 12,
    marginTop: 6,
    fontWeight: '600',
  },
});
