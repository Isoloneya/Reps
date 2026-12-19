# Reps — Offline-First облік силових тренувань та аналітика прогресу

**Reps** — кросплатформна система для ведення щоденника силових тренувань. Мобільний застосунок працює за принципом **offline-first** (швидкий запис підходів однією рукою у залі без інтернету в локальну SQLite із подальшою фоновою синхронізацією), а веб-клієнт надає розширену аналітику: графіки прогресу ваги й тоннажу, розрахунок орієнтовного одноповторного максимуму (1ПМ), особисті рекорди та керування шаблонами програм.

---

## Технологічний стек

| Шар | Технології |
|---|---|
| Мова та валідація | TypeScript, Zod |
| Мобільний клієнт (`apps/mobile`) | React Native (Expo, Expo Router), `expo-sqlite`, `expo-secure-store` |
| Веб-клієнт (`apps/web`) | Next.js (App Router), Tailwind CSS, Recharts |
| Спільна бізнес-логіка (`packages/shared`) | Схеми Zod, формула 1ПМ (Epley), розрахунок тоннажу, правила PR, LWW |
| Сервер і БД (`supabase`) | Supabase (PostgreSQL, Row Level Security, Supabase Auth) |
| Монорепозиторій і тести | npm workspaces, Vitest |

---

## Структура проєкту

```text
Reps/
├── apps/
│   ├── mobile/                  # Expo offline-first мобільний застосунок
│   │   ├── app/                 # Екрани та вкладки («Тренування», «Історія», «Вправи», «Профіль»)
│   │   ├── components/          # UI-компоненти (SetInputRow, RestTimerBar, SyncStatusBanner)
│   │   ├── db/                  # Шар SQLite (схема, транзакції, черга sync_queue)
│   │   └── sync/                # Модуль синхронізації, SecureStore-клієнт, модульні тести
│   └── web/                     # Next.js веб-застосунок для аналізу та шаблонів
│       └── src/
│           ├── app/             # Маршрути (/login, /register, /workouts, /exercises, /templates, /stats)
│           ├── components/      # Графіки Recharts, навігація, таймер відпочинку
│           └── lib/             # Supabase клієнт, репозиторій даних та локальний демо-режим
├── packages/
│   └── shared/                  # Спільний пакет @reps/shared
│       └── src/
│           ├── schemas/         # Схеми Zod (вага 0..1000 крок 0.25, повторення 1..100, сутності)
│           ├── formulas/        # Формули 1ПМ (Epley), об'єм підходу/тренування, тижневий тоннаж
│           └── records/         # Правила особистих рекордів (PR), підказки минулого разу, LWW
├── supabase/
│   ├── config.toml
│   └── migrations/              # SQL-міграції, CHECK-обмеження, політики RLS, view exercise_progress
├── docs/screenshots/            # Ілюстрації інтерфейсу активного тренування та графіків
├── scripts/setup.mjs            # Автоматична підготовка .env та збірка @reps/shared
├── .env.example
└── package.json
```

---

## Скриншоти інтерфейсу

### Активне тренування (таймер відпочинку, підказки минулого разу, валідація підходів)

![Активне тренування](./docs/screenshots/active-workout.svg)

### Графіки прогресу та особисті рекорди (1ПМ, робоча вага, тоннаж)

![Графіки прогресу та особисті рекорди](./docs/screenshots/progress-charts.svg)

---

## Схема синхронізації (Offline-First + Last-Write-Wins)

1. **Клієнтські UUID**: ідентифікатори усіх сутностей генеруються на клієнті, що дозволяє створювати тренування й підходи без доступу до сервера та безпечно повторювати відправку (`upsert`) без дублікатів.
2. **Локальна черга (`sync_queue`)**: кожна зміна миттєво записується в `expo-sqlite` (`is_synced = 0`) і додається до таблиці `sync_queue`. Інтерфейс оновлюється без затримок мережі.
3. **Відправка та Exponential Backoff**: за наявності мережі `SyncEngine` відправляє записи у порядку залежностей (`exercises` → `templates` → `template_exercises` → `workouts` → `workout_sets`). При збої мережі запис залишається в черзі, а наступна спроба планується зі зростаючою затримкою (`2с → 4с → 8с ... до 5 хв`).
4. **Вирішення конфліктів (Last-Write-Wins)**: під час отримання змін (`updated_at > last_sync_at`) та під час серверного `upsert` (тригер `enforce_last_write_wins`) завжди перемагає версія запису з пізнішою відміткою `updated_at`. Видалення виконується м'яко через `deleted_at`.
5. **Захист від аварій**: при закінченні сесії локальні записи зберігаються й прив'язуються до користувача після повторного входу; при пошкодженні локальної SQLite (`PRAGMA integrity_check`) користувачу пропонується повне відновлення даних із сервера.

```mermaid
sequenceDiagram
    participant U as Користувач
    participant UI as Mobile UI
    participant DB as Локальна SQLite + sync_queue
    participant SE as SyncEngine (Backoff + LWW)
    participant SB as Supabase (PostgreSQL + RLS)

    U->>UI: Вводить вагу й повторення (напр. 92.5 кг × 6)
    UI->>UI: Валідація схемою Zod (крок 0.25, повт. 1..100)
    UI->>DB: INSERT/UPDATE workout_sets (is_synced=0) + enqueue sync_queue
    DB-->>UI: Миттєве оновлення екрана + запуск таймера відпочинку

    alt Мережа доступна та сесія активна
        SE->>DB: Читання готових записів із sync_queue
        SE->>SB: UPSERT за UUID (workouts, workout_sets)
        SB->>SB: Перевірка RLS, CHECK та тригера LWW (updated_at)
        SB-->>SE: Підтвердження збереження
        SE->>DB: Видалення з sync_queue, is_synced = 1
        SE->>SB: SELECT змін із updated_at > last_sync_at
        SB-->>SE: Нові та змінені записи з інших пристроїв
        SE->>DB: Застосування за правилом Last-Write-Wins, оновлення last_sync_at
    else Відсутня мережа
        SE->>DB: Збільшення attempts, розрахунок next_retry_at (exponential backoff)
        DB-->>UI: Відображення статусу «Не синхронізовано»
    end
```

---

## Змінні середовища

Скопіюйте `.env.example` у `.env` (автоматично виконується командою `npm run setup`) та вкажіть публічні параметри вашого проєкту Supabase:

| Змінна | Призначення |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL проєкту Supabase для веб-застосунку (`apps/web`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Публічний `anon` ключ Supabase для веб-застосунку |
| `EXPO_PUBLIC_SUPABASE_URL` | URL проєкту Supabase для мобільного застосунку (`apps/mobile`) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Публічний `anon` ключ Supabase для мобільного застосунку |

> **Примітка:** Секретні ключі (`service_role`) у клієнтських застосунках **не використовуються**. Ізоляція даних між користувачами гарантується політиками Row Level Security (RLS) на рівні PostgreSQL. Якщо змінні середовища залишити шаблонними, `apps/web` автоматично працює в інтерактивному локальному демо-режимі з демонстраційними тренуваннями.

---

## Локальний запуск та тестування

```bash
# 1. Встановлення залежностей монорепозиторію
npm install

# 2. Створення .env файлів із .env.example та збірка спільного пакета @reps/shared
npm run setup

# 3. Застосування SQL-міграцій до бази Supabase (за наявності Supabase CLI)
npx supabase db push

# 4. Запуск веб-застосунку (http://localhost:3000)
npm run web

# 5. Запуск мобільного застосунку Expo
npm run mobile
```

### Перевірка якості коду та тести

```bash
# Запуск модульних тестів (@reps/shared формули/схеми/PR + алгоритм синхронізації mobile)
npm test

# Перевірка типів TypeScript у всіх пакетах
npm run typecheck

# Продакшн-збірка спільного пакета та веб-клієнта Next.js
npm run build
```

---

## Розгортання

- **База даних та Auth**: створіть проєкт у Supabase та застосуйте міграції з `supabase/migrations` командою `supabase db push`.
- **Веб-клієнт (`apps/web`)**: розгортається на Vercel (вкажіть Root Directory `apps/web` або команду збірки `npm run build` і змінні `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- **Мобільний клієнт (`apps/mobile`)**: збирається через Expo Application Services (`eas build --platform all` із конфігурацією в `apps/mobile/eas.json`).
