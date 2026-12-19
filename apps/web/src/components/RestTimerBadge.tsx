'use client';

import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';

interface RestTimerBadgeProps {
  secondsRemaining: number;
  isRunning: boolean;
  onStart: (seconds: number) => void;
  onToggle: () => void;
  onReset: () => void;
}

export function RestTimerBadge({
  secondsRemaining,
  isRunning,
  onStart,
  onToggle,
  onReset,
}: RestTimerBadgeProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const mins = Math.floor(secondsRemaining / 60);
  const secs = String(secondsRemaining % 60).padStart(2, '0');

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-950/40 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-300">
          <Timer className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-indigo-300">
            Таймер відпочинку
          </div>
          <div className="font-mono text-2xl font-bold text-white">
            {mins}:{secs}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {[60, 90, 120, 180].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onStart(preset)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-400 hover:text-white"
          >
            {preset}с
          </button>
        ))}

        <button
          type="button"
          onClick={onToggle}
          className="ml-1 flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          {isRunning ? (
            <>
              <Pause className="h-3.5 w-3.5" /> Пауза
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" /> Старт
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
          title="Скинути таймер"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
