import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MobileDataProvider } from '../sync/mobileSessionContext';

export default function RootLayout() {
  return (
    <MobileDataProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#020617' },
          headerTintColor: '#f8fafc',
          contentStyle: { backgroundColor: '#020617' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="workout/active"
          options={{ title: 'Активне тренування' }}
        />
        <Stack.Screen
          name="workout/pick-exercise"
          options={{ title: 'Вибір вправи' }}
        />
        <Stack.Screen
          name="templates"
          options={{ title: 'Шаблони тренувань' }}
        />
        <Stack.Screen
          name="sync-status"
          options={{ title: 'Стан синхронізації' }}
        />
        <Stack.Screen
          name="exercise/[id]"
          options={{ title: 'Прогрес за вправою' }}
        />
      </Stack>
    </MobileDataProvider>
  );
}
