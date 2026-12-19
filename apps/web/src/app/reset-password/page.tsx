'use client';

import { useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { requestPasswordReset } from '@/lib/repository';

const emailOnlySchema = z
  .string()
  .trim()
  .email('Введіть коректну електронну пошту');

export default function ResetPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = emailOnlySchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Некоректна адреса');
      return;
    }

    try {
      await requestPasswordReset(parsed.data);
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося надіслати лист'
      );
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
        <h1 className="text-2xl font-bold text-white">Скидання пароля</h1>
        <p className="mt-1 text-sm text-slate-400">
          Ми надішлемо посилання для відновлення доступу на вашу електронну пошту (AC-12).
        </p>

        {sent ? (
          <div className="mt-5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-4 text-sm text-emerald-200">
            Інструкції для скидання пароля надіслано на <strong>{email}</strong>.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Електронна пошта
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                placeholder="athlete@example.com"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Надіслати лист відновлення
            </button>
          </form>
        )}

        <div className="mt-5 text-center text-sm">
          <Link href="/login" className="text-indigo-400 hover:text-indigo-300">
            ← Повернутися до входу
          </Link>
        </div>
      </div>
    </div>
  );
}
