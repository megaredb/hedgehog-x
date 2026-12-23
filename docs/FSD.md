# FSD-слои hedgehog-x

Актуальная раскладка кода после волны 10 (FSD-01/02/04/07). Страницы остаются в
`src/routes` (Pages); серверный backend — в `src/lib/server` (отдельный серверный
слой вне клиентской иерархии, FSD-03 не входил в эту волну).

## Слои

```text
src/routes/               Pages: страницы, API, form actions (без переноса логики в этой волне)
src/lib/app/              bootstrap: providers, offline-pages, legacy-cleanup
src/lib/widgets/          audio-player (ui/audio + GlobalPlayer + BroadcastProgramSeekBar),
                          header, layout
src/lib/features/         пользовательские сценарии: audio-player/model (audio-store),
                          services (sync/bookmarks/history/likes/...), client (session/auth/
                          push/ui-cookies/...), offline-db (Dexie), downloads/model +
                          downloads/ui/Download.svelte, theme, admin/ui,
                          broadcasts/ui, volume/ui, ...
src/lib/entities/         доменные модели и правила без UI: broadcast, chat, audio
                          (audio-version/audio-queue/html-audio), analytics, moment,
                          notification, subscription, ad, donor, drive, volume, listening
src/lib/shared/           shared/ui (generic shadcn-примитивы + общие overlay/common/
                          brand-icons + TimecodeInput), shared/lib (utils, logger, bridge, page-cache,
                          media-error-reporter, user-avatar, admin-content-helpers, ...), shared/constants,
                          shared/settings, shared/types
src/lib/server/           серверный слой (auth, db, storage, broadcasts, subscriptions, ...)
```

Правило направлений:

- `shared` не импортирует домен и верхние слои; `shared/ui` не знает
  audio-store/html-audio/Dexie/analytics.
- `entities` → `shared`, `entities`; `features` → `shared`, `entities`, `features`;
  `widgets` → `shared`, `entities`, `features`, `widgets`;
  `app` → клиентские слои; `routes` → любой клиентский слой + сервер.
- `server` в runtime импортирует только `shared`, `entities`, `server`; UI-компоненты
  (`shared/ui`, `features/**/ui`, `widgets`, `app`) запрещены и в type-only виде
  для runtime. Обратное направление: клиентские модули могут использовать
  `typeof import('$lib/server/db/schema')` только как типы (остаток FSD-06,
  вынесение DTO в `shared/types`/entities — отдельная задача).
- `server` не импортирует `features/widgets/app` в runtime; чистая
  feature-логика, нужная серверу, лежит в `entities`/`shared`.

## FSD-02: audio-player

`components/ui/audio` (player/provider), `components/audio` (GlobalPlayer,
Download, BroadcastProgramSeekBar, TimecodeInput) перенесены в `widgets/audio-player`;
состояние плеера — `features/audio-player/model/audio-store.svelte.ts`, чистые
аудиомодели — `entities/audio`. `Download.svelte` использует feature-слой
загрузок; `TimecodeInput` — generic-примитив в `shared/ui`.

`ImageLightbox` в `shared/ui/lightbox` больше не импортирует mirror/reporter:
он принимает `getCandidates` и `onError` пропсами (по умолчанию один `src`).
Доменная обвязка (зеркала + `reportUnavailableMedia`) — в
`features/media/MediaLightbox.svelte`; все три страницы используют её.

## FSD-04: public API

`index.ts` добавлены для доменных срезов: все `entities/*`, `features/services`,
`features/client`, `features/downloads`, `features/audio-player`,
`features/theme`, `shared/constants`, `shared/settings`, `shared/types`,
`shared/lib/utils` (+ `cn` вынесен в `shared/lib/cn.ts`, чтобы не конфликтовать
с barrel-директорией), `widgets/header`, `widgets/layout`, UI-примитивы
`shared/ui/*` (включая новые `overlay`, `common`, `brand-icons`, `lightbox`).
Импорты вне слайса переведены на barrel (автоматическим AST-кодмодом, без
циклических импортов — `src/lib/import-cycles.test.ts`).

Замер deep-import долга (runtime-импорты в UI-компоненты не через index):
исходно по ревью — 464; единый счётчик `scripts/check-fsd-boundaries` на HEAD
дал 489, после волны — 390 (из них из `routes` 145 → 96). Общий счётчик
`countDeepImports`: 368 runtime / 406 с type-only остаётся — это в основном
feature-UI (`features/admin/ui`, `features/broadcasts/ui`, ...), внутренние
импорты `widgets/audio-player/ui` и отдельные shared-пути. Правило «нельзя
импортировать внутренний файл слайса» пока проверяется счётчиком, а не
ESLint-ом: для оставшихся срезов нужны отдельные barrel-ы (следующая итерация).

## FSD-07: автоматическая проверка

- `scripts/check-fsd-boundaries.mjs` — полный AST-скан (включая относительные
  импорты и `import type`), правила слоёв, `shared/ui`-запреты, серверный
  runtime-запрет UI; печатает счётчик deep imports; exit 1 при нарушении.
- `src/lib/fsd-boundaries.test.ts` — unit-тест: репозиторий без нарушений,
  классификация направлений и синтетическая фикстура с нарушениями (тест
  падает, если правило перестало ловить shared→features / server→UI).
- `eslint.config.js` — `no-restricted-imports` для каждого клиентского слоя,
  обновлённые FSD-05 (theme/audio-store, dialog-content) и FSD-06 (server →
  components/features/shared-ui/widgets/app, Wave6-совместимость сохранена).

```bash
node scripts/check-fsd-boundaries.mjs
node --import tsx --test src/lib/fsd-boundaries.test.ts
pnpm lint
```

## Что не входило / ограничения

- FSD-03 (перенос логики из route-файлов) не трогали — это следующий агент.
- Серверные DTO по-прежнему частично импортируются клиентом как типы из
  `$lib/server/db/schema` (11 строк в `features/services/{mappers,syncService}.ts`);
  runtime-направления при этом проверяются и чистые.
- `paths.ts` с `$app/paths` намеренно не экспортируется из barrel `shared/lib/utils`,
  чтобы barrel оставался Node/SSR-безопасным для unit-тестов; импортируйте файл
  напрямую.
- Старые пути `src/lib/{components,client,utils,constants,types,settings,actions,
admin,ads,analytics,broadcasts,chat,clips,donors,drive,moments,notifications,
subscriptions,volume}` удалены (не оставлены реэкспорт-мосты); обращайтесь к
  новым путям и barrel-ам.
