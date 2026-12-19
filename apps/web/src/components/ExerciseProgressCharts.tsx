'use client';

import type { ExerciseProgressPoint } from '@reps/shared';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface ExerciseProgressChartsProps {
  series: ExerciseProgressPoint[];
  weightUnit: string;
}

interface CustomDotProps {
  cx?: number;
  cy?: number;
  payload?: ExerciseProgressPoint;
}

function RecordDot({ cx, cy, payload }: CustomDotProps) {
  if (cx === undefined || cy === undefined || !payload) return null;
  if (payload.isWeightRecord) {
    return (
      <g>
        <circle
          cx={cx}
          cy={cy}
          r={7}
          fill="#f59e0b"
          stroke="#fef3c7"
          strokeWidth={2}
        />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={4} fill="#6366f1" />;
}

export function ExerciseProgressCharts({
  series,
  weightUnit,
}: ExerciseProgressChartsProps) {
  if (series.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-400">
        Ще немає завершених робочих підходів для побудови графіків прогресу.
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">
              Динаміка робочої ваги та 1ПМ
            </h3>
            <p className="text-xs text-slate-400">
              Золоті точки позначають встановлення нового рекорду ваги
            </p>
          </div>
          <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300">
            ● Рекорд (PR)
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={series}
              margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="dateLabel"
                stroke="#94a3b8"
                fontSize={12}
                tickLine={false}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={12}
                tickLine={false}
                unit={` ${weightUnit}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '0.75rem',
                  color: '#f8fafc',
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="maxWeight"
                name={`Макс. вага (${weightUnit})`}
                stroke="#6366f1"
                strokeWidth={3}
                dot={<RecordDot />}
                activeDot={{ r: 7 }}
              />
              <Line
                type="monotone"
                dataKey="bestEstimated1RM"
                name={`Орієнтовний 1ПМ (${weightUnit})`}
                stroke="#10b981"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ r: 3, fill: '#10b981' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">
              Об&apos;єм навантаження за тренування
            </h3>
            <p className="text-xs text-slate-400">
              Сумарний тоннаж робочих підходів (вага × повторення)
            </p>
          </div>
          <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300">
            ■ Рекорд об&apos;єму
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={series}
              margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="dateLabel"
                stroke="#94a3b8"
                fontSize={12}
                tickLine={false}
              />
              <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '0.75rem',
                  color: '#f8fafc',
                }}
              />
              <Bar
                dataKey="sessionVolume"
                name={`Об'єм (${weightUnit})`}
                radius={[8, 8, 0, 0]}
              >
                {series.map((entry) => (
                  <Cell
                    key={entry.workoutId}
                    fill={entry.isVolumeRecord ? '#f59e0b' : '#4f46e5'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
