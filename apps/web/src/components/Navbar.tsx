'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  ClipboardList,
  Dumbbell,
  PlayCircle,
  UserCheck,
} from 'lucide-react';

const navLinks = [
  { href: '/workouts', label: 'Історія', icon: Activity },
  { href: '/workouts/active', label: 'Тренування', icon: PlayCircle },
  { href: '/templates', label: 'Шаблони', icon: ClipboardList },
  { href: '/exercises', label: 'Вправи', icon: Dumbbell },
  { href: '/stats', label: 'Статистика', icon: BarChart3 },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/workouts" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-bold text-white shadow-lg shadow-indigo-600/30">
            R
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white">
              Reps
            </span>
            <span className="ml-2 hidden rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300 sm:inline-block">
              Силові тренування
            </span>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== '/workouts' && pathname?.startsWith(item.href)) ||
              (item.href === '/workouts' &&
                pathname?.startsWith('/workouts') &&
                !pathname?.startsWith('/workouts/active'));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <Link
          href="/login"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500 hover:text-white"
        >
          <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>Акаунт</span>
        </Link>
      </div>
    </header>
  );
}
