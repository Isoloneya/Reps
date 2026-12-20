import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SyncStatusBanner } from '../../components/SyncStatusBanner';
import { useMobileData } from '../../sync/mobileSessionContext';

export default function HomeWorkoutTab() {
  const router = useRouter();
  const {
    templates,
    pendingQueueCount,
    syncing,
    lastSyncResult,
    recoverDatabase,
  } = useMobileData();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SyncStatusBanner
        pendingCount={pendingQueueCount}
        syncing={syncing}
        lastResult={lastSyncResult}
        onSyncPress={() => router.push('/sync-status')}
        onRecoverPress={recoverDatabase}
      />

      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>Швидкий запис тренування</Text>
        <Text style={styles.heroSub}>
          Працює повністю без інтернету: підходи миттєво зберігаються в локальну SQLite та синхронізуються при появі мережі.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push('/workout/active')}
        >
          <Text style={styles.primaryButtonText}>+ Почати вільне тренування</Text>
        </Pressable>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Мої шаблони</Text>
        <Pressable onPress={() => router.push('/templates')}>
          <Text style={styles.linkText}>Керувати →</Text>
        </Pressable>
      </View>

      {templates.length === 0 ? (
        <Pressable
          style={styles.emptyCard}
          onPress={() => router.push('/templates')}
        >
          <Text style={styles.emptyTitle}>Ще немає шаблонів</Text>
          <Text style={styles.emptySub}>
            Натисніть, щоб створити шаблон тренування зі списку вправ
          </Text>
        </Pressable>
      ) : (
        templates.map((tpl) => (
          <View key={tpl.id} style={styles.templateCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.templateName}>{tpl.name}</Text>
              <Text style={styles.templateMeta}>
                Вправ у програмі: {tpl.items.length}
              </Text>
            </View>
            <Pressable
              style={styles.startTplBtn}
              onPress={() =>
                router.push({
                  pathname: '/workout/active',
                  params: { templateId: tpl.id },
                })
              }
            >
              <Text style={styles.startTplText}>Старт</Text>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 40 },
  heroCard: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    marginBottom: 22,
  },
  heroTitle: { color: '#ffffff', fontSize: 20, fontWeight: '800' },
  heroSub: { color: '#94a3b8', fontSize: 13, marginTop: 6, lineHeight: 19 },
  primaryButton: {
    marginTop: 16,
    backgroundColor: '#4f46e5',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { color: '#f8fafc', fontSize: 17, fontWeight: '700' },
  linkText: { color: '#818cf8', fontSize: 13, fontWeight: '600' },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderStyle: 'dashed',
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  emptyTitle: { color: '#e2e8f0', fontSize: 15, fontWeight: '700' },
  emptySub: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  templateCard: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  templateName: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  templateMeta: { color: '#94a3b8', fontSize: 12, marginTop: 3 },
  startTplBtn: {
    backgroundColor: '#10b981',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  startTplText: { color: '#022c22', fontWeight: '800', fontSize: 14 },
});
