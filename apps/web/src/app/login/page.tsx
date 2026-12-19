'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authCredentialsSchema } from '@reps/shared';
import {
  deleteOwnAccount,
  fetchDashboardSnapshot,
  signInWithEmail,
  signOutUser,
} from '@/lib/repository';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('athlete@reps.app');
  const [password, setPassword] = useState('strength123');
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    email: string;
  } | null>(null);
  const [mode, setMode] = useState<'supabase' | 'local-demo'>('local-demo');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchDashboardSnapshot().then((snap) => {
      setCurrentUser(snap.user);
      setMode(snap.mode);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const parsed = authCredentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Перевірте введені дані');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmail(parsed.data.email, parsed.data.password);
      router.push('/workouts');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка входу');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    await signOutUser();
    setCurrentUser(null);
    setMessage('Ви вийшли з облікового запису.');
  }

  async function handleDeleteAccount() {
    if (
      !window.confirm(
        'Видалити акаунт та всі пов’язані тренування, шаблони й власні вправи безповоротно?'
      )
    ) {
      return;
    }
    await deleteOwnAccount();
    setCurrentUser(null);
    setMessage('Акаунт і всі пов’язані дані видалено.');
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
        <div className="mb-5">
          <span className="inline-block rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300">
            {mode === 'supabase'
              ? 'Supabase Auth підключено'
              : 'Локальний демо-режим'}
          </span>
          <h1 className="mt-3 text-2xl font-bold text-white">Вхід у Reps</h1>
          <p className="mt-1 text-sm text-slate-400">
            Увійдіть для синхронізації історії тренувань та шаблонів між пристроями.
          </p>
        </div>

        {currentUser && (
          <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-4">
            <div className="text-xs text-emerald-300">Активна сесія</div>
            <div className="mt-0.5 font-medium text-white">
              {currentUser.email}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white"
              >
                Вийти
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-900/50"
              >
                Видалити акаунт (AC-11)
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}
        {message && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Електронна пошта
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">
                Пароль
              </label>
              <Link
                href="/reset-password"
                className="text-xs text-indigo-400 hover:text-indigo-300"
              >
                Забули пароль?
              </Link>
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading ? 'Вхід...' : 'Увійти'}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-slate-400">
          Ще немає облікового запису?{' '}
          <Link
            href="/register"
            className="font-medium text-indigo-400 hover:text-indigo-300"
          >
            Зареєструватися
          </Link>
        </div>
      </div>
    </div>
  );
}
