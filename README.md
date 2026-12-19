# Reps — Система обліку силових тренувань та аналізу прогресу

**Reps** — кросплатформна система для ведення щоденника силових тренувань. Мобільний застосунок працює за принципом **offline-first** (миттєвий запис підходів однією рукою в локальну базу SQLite навіть без інтернету з подальшою фоновою синхронізацією), а веб-клієнт призначений для перегляду історії, керування шаблонами програм та аналізу графіків прогресу й особистих рекордів.

---

## Технологічний стек

| Рівень | Технології |
|---|---|
| Мова та валідація | TypeScript, Zod |
| Мобільний застосунок (`apps/mobile`) | React Native (Expo, Expo Router), `expo-sqlite`, `expo-secure-store` |
| Веб-застосунок (`apps/web`) | Next.js (App Router), Tailwind CSS, Recharts |
| Спільна логіка (`packages/shared`) | Схеми валідації Zod, формули 1ПМ (Еплі) та об'єму, правила рекордів, вирішення конфліктів |
| Сервер і БД (`supabase`) | Supabase (PostgreSQL, Row Level Security, Supabase Auth) |
| Монорепозиторій і тести | npm workspaces, Vitest |

---

## Структура проєкту

```text
Reps/
├── apps/
│   ├── mobile/
│   │   ├── app/
│   │   ├── components/
│   │   ├── db/
│   │   └── sync/
│   └── web/
│       └── src/
│           ├── app/
│           ├── components/
│           └── lib/
├── packages/
│   └── shared/
│       └── src/
│           ├── schemas/
│           ├── formulas/
│           └── records/
├── supabase/
│   ├── config.toml
│   └── migrations/
├── docs/screenshots/
├── scripts/setup.mjs
├── .env.example
└── package.json
```

---

## Інтерфейс системи

### Активне тренування

![Активне тренування](./docs/screenshots/active-workout.svg)

### Графіки прогресу та особисті рекорди

![Графіки прогресу та особисті рекорди](./docs/screenshots/progress-charts.svg)

---

## Схема синхронізації

1. **Клієнтські ідентифікатори (UUID)**: генеруються на клієнті, завдяки чому записи створюються без мережі, а повторна відправка через `upsert` є ідемпотентною і не утворює дублікатів.
2. **Локальна черга (`sync_queue`)**: кожна зміна одразу записується в `expo-sqlite` (`is_synced = 0`) та додається в чергу відправки. Інтерфейс оновлюється миттєво.
3. **Відправка зі зростаючою затримкою**: за наявності мережі модуль синхронізації відправляє записи за порядком залежностей (`exercises` → `templates` → `template_exercises` → `workouts` → `workout_sets`). У разі помилки мережі дані залишаються в черзі, а повтор виконується за експоненційною затримкою (`2с → 4с → 8с ... до 5 хв`).
4. **Вирішення конфліктів**: під час отримання оновлень (`updated_at > last_sync_at`) та під час серверного `upsert` (тригер `enforce_last_write_wins`) перемагає запис із пізнішою відміткою `updated_at`. Видалення виконується м'яко через поле `deleted_at`.
5. **Відновлення після збоїв**: при завершенні сесії локальні записи зберігаються і синхронізуються після повторного входу; при пошкодженні локальної бази (`PRAGMA integrity_check`) доступне повторне завантаження даних із сервера.

```mermaid
sequenceDiagram
    participant U as Користувач
    participant UI as Мобільний інтерфейс
    participant DB as Локальна SQLite + sync_queue
    participant SE as Модуль синхронізації
    participant SB as Supabase PostgreSQL + RLS

    U->>UI: Введення ваги та повторень (92.5 кг × 6)
    UI->>UI: Перевірка схемою Zod (крок 0.25, повторення 1..100)
    UI->>DB: Запис у workout_sets (is_synced=0) та sync_queue
    DB-->>UI: Миттєве оновлення екрана і запуск таймера відпочинку

    alt Мережа наявна та сесія дійсна
        SE->>DB: Вибірка готових записів із sync_queue
        SE->>SB: UPSERT за UUID у workouts та workout_sets
        SB->>SB: Перевірка RLS, CHECK та тригера updated_at
        SB-->>SE: Підтвердження збереження
        SE->>DB: Очищення елемента sync_queue, is_synced = 1
        SE->>SB: SELECT записів із updated_at > last_sync_at
        SB-->>SE: Оновлені записи з сервера
        SE->>DB: Застосування за часом останньої зміни, оновлення last_sync_at
    else Мережа відсутня
        SE->>DB: Оновлення attempts та next_retry_at
        DB-->>UI: Відображення статусу «Не синхронізовано»
    end
```

---

## Змінні середовища

Файл `.env` формується на основі `.env.example` під час виконання `npm run setup`:

| Змінна | Призначення |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Публічний URL Supabase для веб-клієнта |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Публічний `anon` ключ Supabase для веб-клієнта |
| `EXPO_PUBLIC_SUPABASE_URL` | Публічний URL Supabase для мобільного клієнта |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Публічний `anon` ключ Supabase для мобільного клієнта |

Секретні серверні ключі у клієнтах не використовуються. Доступ до даних розмежовується політиками Row Level Security (RLS) на боці бази даних. За порожніх змінних веб-застосунок працює у локальному автономному режимі.

---

## Запуск проєкту

Встановлення залежностей та підготовка середовища:

```bash
npm install
npm run setup
```

Застосування міграцій бази даних через Supabase CLI:

```bash
npx supabase db push
```

Запуск веб-версії та мобільного застосунку:

```bash
npm run web
npm run mobile
```

Перевірка тестів, типів та збірки:

```bash
npm test
npm run typecheck
npm run build
```

---

## Розгортання (безкоштовні тарифи Hobby / Free)

Усі компоненти системи розраховані на безкоштовні плани без платних підписок:

- **Supabase (Free Plan)**: PostgreSQL, Row Level Security та Email Auth із застосуванням міграцій з `supabase/migrations`. При тимчасовому призупиненні неактивного проєкту на безкоштовному плані мобільний клієнт продовжує роботу локально в `expo-sqlite`, а веб-клієнт автоматично переходить у локальний режим без втрати працездатності.
- **Vercel (Hobby Plan)**: безкоштовний хостинг Next.js із готовою монорепозиторною конфігурацією `vercel.json` без платних функцій.
- **Expo Go та EAS (Free Plan)**: локальний запуск на фізичному телефоні через безкоштовний клієнт Expo Go та хмарна збірка прямого інсталяційного пакета Android `.apk` (`apps/mobile/eas.json`) без платних акаунтів Google Play Console чи Apple Developer.
