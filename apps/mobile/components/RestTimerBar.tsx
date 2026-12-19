import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface RestTimerBarProps {
  seconds: number;
  running: boolean;
  onStartPreset: (sec: number) => void;
  onToggle: () => void;
}

export function RestTimerBar({
  seconds,
  running,
  onStartPreset,
  onToggle,
}: RestTimerBarProps) {
  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, '0');

  return (
    <View style={styles.container}>
      <View>
        <Text style={styles.label}>ВІДПОЧИНОК</Text>
        <Text style={styles.timer}>
          {mins}:{secs}
        </Text>
      </View>

      <View style={styles.controls}>
        {[60, 90, 120].map((preset) => (
          <Pressable
            key={preset}
            style={styles.presetBtn}
            onPress={() => onStartPreset(preset)}
          >
            <Text style={styles.presetText}>{preset}с</Text>
          </Pressable>
        ))}

        <Pressable style={styles.toggleBtn} onPress={onToggle}>
          <Text style={styles.toggleText}>{running ? 'Пауза' : 'Старт'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1e1b4b',
    borderColor: '#4f46e5',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  label: {
    color: '#a5b4fc',
    fontSize: 10,
    fontWeight: '700',
  },
  timer: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  presetBtn: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  presetText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '600',
  },
  toggleBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  toggleText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
});
