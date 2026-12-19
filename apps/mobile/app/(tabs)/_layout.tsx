import React from 'react';
import { Tabs } from 'expo-router';

/**
 * AC-03: Mobile вкладки «Тренування», «Історія», «Вправи», «Профіль»
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#020617' },
        headerTintColor: '#f8fafc',
        tabBarStyle: {
          backgroundColor: '#0f172a',
          borderTopColor: '#1e293b',
          height: 62,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: '#818cf8',
        tabBarInactiveTintColor: '#94a3b8',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Тренування',
          tabBarLabel: 'Тренування',
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Історія',
          tabBarLabel: 'Історія',
        }}
      />
      <Tabs.Screen
        name="exercises"
        options={{
          title: 'Вправи',
          tabBarLabel: 'Вправи',
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Профіль та синхронізація',
          tabBarLabel: 'Профіль',
        }}
      />
    </Tabs>
  );
}
