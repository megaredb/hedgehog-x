# FSD-слои hedgehog-x

Актуальная раскладка кода после волн 10–11 (FSD-01/02/04/06/07). Страницы остаются в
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
                          push/...), analytics (Umami + heartbeat), offline-db (Dexie), downloads/model +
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
  для runtime. Обратное направление: клиентские модули не импортируют сервер
  даже типами; публичные структуры строк описаны в `shared/types/server-rows.ts`.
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
`features/theme`, `features/analytics`, `features/offline-db`, `shared/constants`,
`shared/settings`, `shared/types`,
`shared/lib/utils` (+ `cn` вынесен в `shared/lib/cn.ts`, чтобы не конфликтовать
с barrel-директорией), `widgets/header`, `widgets/layout`, UI-примитивы
`shared/ui/*` (включая новые `overlay`, `common`, `brand-icons`, `lightbox`).
Импорты вне слайса переведены на barrel (автоматическим AST-кодмодом, без
циклических импортов — `src/lib/import-cycles.test.ts`).

Замер deep-import долга (`countDeepImports`): 368 runtime / 406 с type-only
на старте волны 11 → **0 runtime / 0 с type-only** сейчас. Помимо кодмода
публичные API дополнены: `features/downloads` экспортирует UI-компоненты
(`Download`, `DownloadChapterRow`, `DownloadVolumeGroup`), `server/db` —
`schema`/`auth.schema`/`errors`, `features/offline-db` разделён на `db.ts`
(типы и Dexie) и `index.ts` (barrel: db, hydrate, syncState, useLiveQuery),
чтобы barrel не образовал цикл с `syncState`/`hydrate`. Чистые хелперы вынесены
из циклических barrel-ов: `shared/lib/plural.ts`, `shared/lib/playback-rate.ts`,
`shared/lib/ui-cookies.ts`, `shared/lib/auth-storage.ts` (+ `LinkedAccount` в
`shared/types/auth.ts`), а клиентская аналитика — в `features/analytics`;
`shared/lib` намеренно без barrel, поэтому такие прямые импорты не deep-import.

При исправлении сканера обнаружено, что `sourceForSvelte` терял переводы строк
внутри `<script>`, из-за чего `//`-комментарий «съедал» следующие импорты;
теперь новые строки сохраняются, а счётчик видит, например, все импорты
`routes/+layout.svelte`.

## FSD-07: автоматическая проверка

- `scripts/check-fsd-boundaries.mjs` — полный AST-скан (включая относительные
  импорты и `import type`), правила слоёв, `shared/ui`-запреты, серверный
  runtime-запрет UI; печатает счётчик deep imports; exit 1 при нарушении.
  Сохраняет переводы строк в `<script>` Svelte-компонентов.
- `src/lib/fsd-boundaries.test.ts` — unit-тест: репозиторий без нарушений,
  классификация направлений, синтетическая фикстура с нарушениями и проверка,
  что `countDeepImports` даёт 0 runtime / 0 type-only, плюс регрессия на
  импорт после `//`-комментария в Svelte.
- `eslint.config.js` — `no-restricted-imports` для каждого клиентского слоя,
  FSD-05 (theme/audio-store, dialog-content), FSD-06 (server →
  components/features/shared-ui/widgets/app, Wave6-совместимость сохранена) и
  локальное правило `fsd/no-deep-imports`: запрещает `$lib`/относительные
  импорты внутренних файлов barrel-срезов (static, re-export, dynamic,
  `import type`), пропуская тесты и импорты внутри своего слайса.

```bash
node scripts/check-fsd-boundaries.mjs
node --import tsx --test src/lib/fsd-boundaries.test.ts
pnpm lint
```

## Что не входило / ограничения

- FSD-03 (перенос логики из route-файлов) не трогали — это следующий агент.
- FSD-06 закрыт: 11 `typeof import('$lib/server/db/schema')` в
  `features/services/{mappers,syncService}.ts` заменены структурными DTO из
  `shared/types/server-rows.ts`; клиент больше не импортирует `$lib/server`.
- `paths.ts` с `$app/paths` намеренно не экспортируется из barrel `shared/lib/utils`,
  чтобы barrel оставался Node/SSR-безопасным для unit-тестов; импортируйте файл
  напрямую.
- Старые пути `src/lib/{components,client,utils,constants,types,settings,actions,
admin,ads,analytics,broadcasts,chat,clips,donors,drive,moments,notifications,
subscriptions,volume}` удалены (не оставлены реэкспорт-мосты); обращайтесь к
  новым путям и barrel-ам.
