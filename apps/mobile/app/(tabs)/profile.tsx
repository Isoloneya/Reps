import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { authCredentialsSchema } from '@reps/shared';
import { useMobileData } from '../../sync/mobileSessionContext';

export default function ProfileSyncTab() {
  const router = useRouter();
  const {
    userEmail,
    pendingQueueCount,
    lastSyncResult,
    syncing,
    triggerSync,
    recoverDatabase,
    signIn,
    signUp,
    sendPasswordReset,
    signOut,
    deleteAccount,
  } = useMobileData();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleAuth(mode: 'signin' | 'signup') {
    setFeedback(null);
    const parsed = authCredentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFeedback(parsed.error.issues[0]?.message ?? 'Некоректні дані');
      return;
    }

    try {
      if (mode === 'signin') {
        await signIn(parsed.data.email, parsed.data.password);
        setFeedback('Вхід виконано. Локальні записи збережено та синхронізовано.');
      } else {
        await signUp(parsed.data.email, parsed.data.password);
        setFeedback('Акаунт створено.');
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Помилка автентифікації');
    }
  }

  async function handleResetPassword() {
    if (!email.trim()) {
      setFeedback('Введіть електронну пошту для скидання пароля');
      return;
    }
    try {
      await sendPasswordReset(email.trim());
      setFeedback('Лист для скидання пароля надіслано.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Помилка скидання пароля');
    }
  }

  function confirmDeleteAccount() {
    Alert.alert(
      'Видалення акаунта',
      'Видалити обліковий запис і всі тренування безповоротно?',
      [
        { text: 'Скасувати', style: 'cancel' },
        {
          text: 'Видалити',
          style: 'destructive',
          onPress: () => {
            void deleteAccount();
          },
        },
      ]
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Стан синхронізації</Text>
        <Text style={styles.metaLine}>
          Записів у черзі відправки: {pendingQueueCount}
        </Text>
        <Text style={styles.metaLine}>
          Остання синхронізація:{' '}
          {lastSyncResult?.lastSyncAt
            ? new Date(lastSyncResult.lastSyncAt).toLocaleTimeString('uk-UA')
            : 'ще не виконувалась'}
        </Text>
        {lastSyncResult?.errorMessage && (
          <Text style={styles.warnText}>{lastSyncResult.errorMessage}</Text>
        )}

        <View style={styles.rowBtns}>
          <Pressable
            style={styles.primaryBtn}
            onPress={triggerSync}
            disabled={syncing}
          >
            <Text style={styles.btnText}>
              {syncing ? 'Синхронізація...' : 'Синхронізувати зараз'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.secondaryBtn}
            onPress={() => router.push('/sync-status')}
          >
            <Text style={styles.secondaryBtnText}>
              Переглянути чергу синхронізації
            </Text>
          </Pressable>

          <Pressable style={styles.secondaryBtn} onPress={recoverDatabase}>
            <Text style={styles.secondaryBtnText}>
              Перезавантажити із сервера
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Обліковий запис</Text>
        <Text style={styles.subText}>
          Токен сесії зберігається у захищеному сховищі пристрою. Повторний вхід не видаляє локальні записи.
        </Text>

        {userEmail ? (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.loggedEmail}>Активна сесія: {userEmail}</Text>
            <Pressable style={styles.secondaryBtn} onPress={signOut}>
              <Text style={styles.secondaryBtnText}>Вийти з акаунта</Text>
            </Pressable>
            <Pressable
              style={[styles.dangerBtn, { marginTop: 10 }]}
              onPress={confirmDeleteAccount}
            >
              <Text style={styles.dangerText}>
                Видалити акаунт та всі дані
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ marginTop: 12 }}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Електронна пошта"
              placeholderTextColor="#64748b"
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Пароль (від 6 символів)"
              placeholderTextColor="#64748b"
              secureTextEntry
              style={styles.input}
            />

            {feedback && <Text style={styles.feedbackText}>{feedback}</Text>}

            <Pressable
              style={styles.primaryBtn}
              onPress={() => handleAuth('signin')}
            >
              <Text style={styles.btnText}>Увійти</Text>
            </Pressable>
            <Pressable
              style={[styles.secondaryBtn, { marginTop: 8 }]}
              onPress={() => handleAuth('signup')}
            >
              <Text style={styles.secondaryBtnText}>Зареєструватися</Text>
            </Pressable>
            <Pressable
              style={{ marginTop: 10, alignItems: 'center' }}
              onPress={handleResetPassword}
            >
              <Text style={{ color: '#818cf8', fontSize: 13 }}>
                Скинути пароль електронною поштою
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: { color: '#ffffff', fontSize: 17, fontWeight: '700', marginBottom: 6 },
  metaLine: { color: '#cbd5e1', fontSize: 13, marginTop: 4 },
  subText: { color: '#94a3b8', fontSize: 12, lineHeight: 18 },
  warnText: { color: '#fbbf24', fontSize: 12, marginTop: 8 },
  rowBtns: { marginTop: 14, gap: 8 },
  primaryBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  secondaryBtn: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#e2e8f0', fontWeight: '600', fontSize: 13 },
  dangerBtn: {
    backgroundColor: '#3b0a14',
    borderColor: '#f43f5e',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerText: { color: '#fda4af', fontWeight: '700', fontSize: 13 },
  input: {
    backgroundColor: '#020617',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 12,
    color: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    marginBottom: 10,
  },
  loggedEmail: {
    color: '#34d399',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  feedbackText: { color: '#c7d2fe', fontSize: 12, marginBottom: 10 },
});
