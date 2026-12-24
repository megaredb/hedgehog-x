# FSD-слои hedgehog-x

Актуальная раскладка кода после волн 10–12 (FSD-01/02/03/04/06/07) и UI-рефакторинга
(16 вертикальных срезов; статус и ограничения — `docs/UI_REFACTOR.md`). Страницы остаются в
`src/routes` (Pages) как тонкие адаптеры; серверный backend — в `src/lib/server`
(отдельный серверный слой вне клиентской иерархии).

## Слои

```text
src/routes/               Pages: +page.svelte рендерит feature-компонент, +page.server.ts
                          реэкспортирует load/actions из $lib/server/*-page.ts; API — +server.ts
src/lib/app/              bootstrap: root-layout.svelte.ts (эффекты root layout), legacy-cleanup
src/lib/widgets/          audio-player (ui/audio + GlobalPlayer + BroadcastProgramSeekBar),
                          header, layout, volume-header, volume-chapters-tab,
                          volume-illustrations-tab, volume-bookmarks-tab,
                          volume-discussion-panel, book-tabs, ad-banner,
                          media-library-browser, broadcast-playlist-editor,
                          broadcast-program-panel; ui-board — dev-доска (не продуктовый widget)
src/lib/features/         пользовательские сценарии: audio-player/model (audio-store),
                          services (sync/bookmarks/history/likes/...), client (session/auth/
                          push/...), analytics (Umami + heartbeat), offline-db (Dexie), downloads/model +
                          downloads/ui (включая DownloadsPage), theme, admin/ui (page-компоненты
                          и секции по доменам), broadcasts (model/page-controller + ui),
                          settings (model/settings-helpers + ui/SettingsPage), auth (ui + providers),
                          offline-pages, notifications, profile, bookmarks/ui, volume/ui, ...
src/lib/entities/         доменные модели и правила без UI: broadcast, chat, audio
                          (audio-version/audio-queue/html-audio), analytics, moment,
                          notification, subscription, ad, donor, drive, volume, listening
src/lib/shared/           shared/ui (generic shadcn-примитивы + общие overlay/common/
                          brand-icons + TimecodeInput), shared/lib (utils, logger, bridge, page-cache,
                          media-error-reporter, user-avatar, admin-content-helpers, ...), shared/constants,
                          shared/settings, shared/types
src/lib/server/           серверный слой (auth, db, storage, broadcasts, subscriptions, ...)
```

**Слой pages.** Помимо `src/routes`-адаптеров, роль pages выполняют page-level
композиции, перечисленные в `scripts/fsd-pages.mjs`: корневые shell-компоненты
`*Page.svelte` (BookPage, BookVolumePage, BooksPage, BroadcastDetailPage,
BroadcastsNewPage, BroadcastForm и т.д.) и их секции/диалоги, оставшиеся рядом с
feature-моделями. Вся админская UI-обвязка `features/admin/ui/**` по умолчанию
считается page-level (исключения — `toast.svelte.ts`, `shared-parts` и
`media/media-parts`, которые импортируют widgets). Каталог `src/lib/pages/**`
также зарезервирован под pages: новый page-оркестратор можно вынести туда.

Это осознанная фиксация page-level ролей в boundary/ESLint (без переноса файлов
из `features/**`, чтобы не ломать параллельную декомпозицию страниц):
`scripts/check-fsd-boundaries.mjs` и `eslint.config.js` читают один и тот же
manifest. `src/lib/widgets/ui-board/**` — dev-витрина, а не продуктовый widget:
она может импортировать любой клиентский слой.

Правило направлений:

- `shared` не импортирует домен и верхние слои; `shared/ui` не знает
  audio-store/html-audio/Dexie/analytics.
- `entities` → `shared`, `entities`; `features` → `shared`, `entities`, `features`;
  `widgets` → `shared`, `entities`, `features`, `widgets`;
  `pages` → `shared`, `entities`, `features`, `widgets`, `pages`;
  `app` → клиентские слои; `routes` → любой клиентский слой + сервер.
- Только `pages` (и dev-доска `widgets/ui-board`) могут собирать widgets.
  `features` не импортирует ни `widgets`, ни `pages`; `widgets` — ни `pages`,
  ни `app`. `pages` может только type-only импортировать серверные DTO.
- `server` в runtime импортирует только `shared`, `entities`, `server`; UI-компоненты
  (`shared/ui`, `features/**/ui`, `widgets`, `app`) запрещены и в type-only виде
  для runtime. Обратное направление: клиентские модули не импортируют сервер в
  runtime; type-only импорт серверных типов данных (`*PageData`, DTO) разрешён и
  используется для пропсов вынесенных page-компонентов. Публичные структуры строк
  описаны в `shared/types/server-rows.ts`.
- `server` не импортирует `features/widgets/app` в runtime; чистая
  feature-логика, нужная серверу, лежит в `entities`/`shared`.

## Widget vs feature: критерий и состояние

FSD — это матрёшка `app → pages → widgets → features → entities → shared`. Widget может
содержать другие widgets; соседей соединяет родитель или слот (`children` /
`<TabContentSlot />`). Прямой импорт widget → widget допустим для составного
widget только через public API и без циклов.

**Критерий — роль и владение, не размер файла.** `shared` — общее без доменного смысла;
`entities` — типы и правила домена; `features` — пользовательский сценарий/действие;
`widgets` — самостоятельный составной блок, который собирает entities/features и имеет
собственное состояние/модель либо стабильно переиспользуется как продуктовый блок.
Большой файл сам по себе — не widget. Одно действие, часть сценария, модель или типы —
не widget. Если композиция живёт в одном сценарии и не самостоятельна, она остаётся
feature composition и не называется widget’ом.

По каждому кандидату проверяются пять вопросов: (1) это самостоятельный блок, который
описывается одной фразой «это — [блок]»; (2) он собирает несколько entities/features;
(3) есть ли собственное состояние/модель или переиспользование; (4) останется ли он
понятным без текущего места; (5) не является ли он частью одного сценария без
самостоятельного смысла.

**Фактическое состояние (2026-12-25).** Утверждённые widget-кандидаты перенесены в
`src/lib/widgets`: `volume-header`, `volume-chapters-tab`,
`volume-illustrations-tab`, `volume-bookmarks-tab`, `volume-discussion-panel`,
`ad-banner` (вместе с `ad-slot-parts`), `media-library-browser`,
`broadcast-playlist-editor`, `broadcast-program-panel`. Собран `widgets/book-tabs`:
контейнер `Tabs.Root` + `VolumePageNav` с дочерним содержимым вкладок
(`children`-слот); `VolumeBookmarksTab`, `VolumeChaptersTab`,
`VolumeIllustrationsTab` и `VolumeDiscussionPanel` подключены как дочерние widgets.
Публичные API — `index.ts` в каждом новом widget-срезе; роуты и behavior не менялись.

Оставлены feature compositions (не widgets): `broadcast-chat`, `SubscriptionPage`,
карточки `AdminAnalyticsPage`, `SiteTranslatorsSection`,
`ContentIllustrationsTab`, `BroadcastStage` и page-bound секции. На доске секция
`level-widgets` переименована в `level-feature-compositions` («feature compositions»):
в ней остались только feature-композиции; продуктовые widgets показаны в разделах
chrome / player / broadcast / dnd и перечислены в Inventory. `widgets/chapter-list`
как отдельный widget не создавался: список глав остаётся частью
`volume-chapters-tab`/`chapter-parts`.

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

## shared/ui: состав и specimen-покрытие

34 подпапки `src/lib/shared/ui` (на 2026-12-24): `accordion`, `alert`, `avatar`, `badge`,
`brand-icons`, `breadcrumb`, `button`, `card`, `common`, `date-time-picker-parts`, `dialog`,
`drawer`, `dropdown-menu`, `empty`, `input`, `item`, `label`, `lightbox`, `overlay`,
`pagination`, `progress`, `select`, `seo`, `separator`, `sheet`, `skeleton`, `slider`,
`spinner`, `status-badge`, `switch`, `table`, `tabs`, `textarea`, `tooltip`. В корне также
лежат `date-time-picker.svelte`, `TimecodeInput.svelte`, `MarqueeText.svelte`.

**Статус specimen-покрытия:** 24 папки имеют прямой импорт из `src/lib/widgets/ui-board`;
10 — нет собственного specimen’а: `accordion`, `avatar`, `breadcrumb`, `drawer`,
`dropdown-menu`, `item`, `label`, `seo`, `separator`, `table`. Часть из них рендерится
косвенно (`avatar` через `UserAvatar`, `breadcrumb` через `AppBreadcrumbs`), но
отдельного specimen’а не имеет. `drawer` — приоритет №1: 11 Svelte-компонентов,
используется в `GlobalPlayerDrawer`, `ChapterCommentsHeader` и др. Цель покрытия —
минимум один specimen на каждую папку `shared/ui`, `widgets/*`, `features/*`, `entities/*`
или явно задокументированное исключение.

## Доска и покрытие

`/dev/ui-board` — кураторская выборка, а не полный атлас. На 2026-12-24: 186 specimen’ов
против 911 production Svelte-файлов (без `ui-board` и dev-маршрутов). Отсутствие
specimen’а не означает отсутствие компонента. `Inventory` автоматически перечисляет
только `.svelte`; `.ts`-слои `app`, `entities`, `server` видны только счётчиками/путями.
Цель покрытия — по папкам, а не по каждому файлу; см. QA-чек-лист в `docs/UI_REFACTOR.md`.

## FSD-04: public API

`index.ts` добавлены для доменных срезов: все `entities/*`, `features/services`,
`features/client`, `features/downloads`, `features/audio-player`,
`features/theme`, `features/analytics`, `features/offline-db`, `shared/constants`,
`shared/settings`, `shared/types`,
`shared/lib/utils` (+ `cn` вынесен в `shared/lib/cn.ts`, чтобы не конфликтовать
с barrel-директорией), `widgets/header`, `widgets/layout`, новые `widgets/volume-*`,
`widgets/book-tabs`, `widgets/ad-banner`, `widgets/media-library-browser`,
`widgets/broadcast-playlist-editor`, `widgets/broadcast-program-panel` (их
`ad-slot-parts` — отдельный barrel), UI-примитивы `shared/ui/*` (включая новые
`overlay`, `common`, `brand-icons`, `lightbox`), а также `features/volume/model`
(чистые типы и helpers вкладок тома, вынесенные из `ui/page-parts/volume-page.ts`).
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

## FSD-03: Page = композиция + load-адаптер

Волна 12. Замер (без API и тестов): 38 `+page.svelte` — 22 691 строка → **358**;
33 `+page.server.ts` — 7 506 → **65**; все не-API route-файлы — 83 файла / 35 793 →
84 / **1 158**. Все страницы теперь ≤ 35 строк, вся page-логика — в features/widgets,
серверные операции — в `src/lib/server/*-page.ts` (по границе слоёв `features` не может
runtime-импортировать `server`, поэтому «feature/server» живёт в server-слое).

- `broadcasts/[id]`: `page-controller.svelte.ts` (3 610) →
  `features/broadcasts/model/page-controller.svelte.ts`; серверный load (181) →
  `lib/server/broadcasts-page.ts` (`loadBroadcastPage`, `BroadcastPageData`);
  `+page.svelte` → `features/broadcasts/ui/BroadcastDetailPage.svelte`.
- Root layout: скрипт и эффекты (873) → `lib/app/root-layout.svelte.ts` (`createRootLayout`,
  runes/lifecycle в контексте инициализации layout); `+layout.server.ts` →
  `lib/server/layout-page.ts`. Route `+layout.svelte` (229) оставляет разметку/импорты и
  получает состояние через getter-контроллер (данные — через `() => data`, чтобы layout
  оставался реактивным). `offline-pages` → `features/offline-pages`, `providers` →
  `features/auth/providers.ts`: фичи не импортируют app (направление слоёв).
- Settings: `settings-helpers.ts` + тест → `features/settings/model/`; `+page.svelte` →
  `features/settings/ui/SettingsPage.svelte`; `+page.server.ts` → `lib/server/settings-page.ts`.
- Admin: page-компоненты `admin/site`, `admin/content`, `admin/users` →
  `features/admin/ui/{site,content,users}/`, их серверы → `lib/server/admin-{site,content,users}-page.ts`.
  Также вынесены страницы и/или серверы `admin/{home,broadcasts,broadcasts/new,broadcasts/assets,
analytics,errors,media,moments,notifications,subscriptions,users/integrations}`.
- Остальные вынесенные страницы: `showcase` (главная), `about`/`community`, `auth`, `books`/
  `books/[bookId]`/`[volumeId]`, `broadcasts` (список/new), `bookmarks` (список/clip), `history`,
  `downloads`, `donors`, `notifications`, `profile/moments`, `subscription` — в
  `features/**/ui`; их load/actions — в `lib/server/*-page.ts`; route-файлы — 6–9-строчные
  адаптеры. `features/downloads/index.ts` дополнительно экспортирует `DownloadsPage`
  (единственное добавление в barrel); внутри слайса страница импортирует model/ui напрямую,
  без цикла с barrel. `load-side-effects.test.ts` читает новые пути — проверяемые инварианты
  не менялись.
- Типы данных страниц: серверные модули экспортируют `*PageData`/`*ActionData`
  (`AwaitedActions` для action-результатов); клиентские компоненты берут их type-only и
  пересекают с `LayoutPageData` там, где используются поля родительского layout
  (`isFullAdmin`, `canSubmitTimecodes`, `ssrUser`, `subscriptionActive`, ...).

Остаётся в routes: API `+server.ts` (вне FSD-03), статические `privacy`/`terms`/`support`
(≤ 35 строк) и redirect `admin/[legacy]`. Route-страницы больше не содержат бизнес-логики,
CRUD/SQL/form actions; `+page.svelte` — рендер feature-компонента, `+page.server.ts` —
реэкспорт `load`/`actions`.

## FSD-07: автоматическая проверка

-- `scripts/check-fsd-boundaries.mjs` — полный AST-скан (включая относительные
импорты и `import type`), правила слоёв (включая `pages`), `shared/ui`-запреты,
серверный runtime-запрет UI; печатает счётчик deep imports; exit 1 при нарушении.
Сохраняет переводы строк в `<script>` Svelte-компонентов. Роли pages берёт из
`scripts/fsd-pages.mjs`.
-- `scripts/fsd-pages.mjs` — единый manifest page-level композиций для guard и ESLint:
`PAGE_COMPONENTS` (BookPage, BookVolumePage, BooksPage, BroadcastDetailPage,
BroadcastsNewPage, BroadcastForm, BroadcastProgramTab, BroadcastDetailSidebar и
page-parts-барьеры) + правило «вся `features/admin/ui/**`, кроме
`toast.svelte.ts`, `shared-parts` и `media/media-parts`». Поддерживает и
`src/lib/pages/**`.
-- `src/lib/fsd-boundaries.test.ts` — unit-тест: репозиторий без нарушений,
классификация направлений (pages → widgets разрешён, features → widgets/pages и
widgets → pages запрещены), синтетическая фикстура с нарушениями и проверка,
что `countDeepImports` даёт 0 runtime / 0 type-only, плюс регрессия на
импорт после `//`-комментария в Svelte.
-- `eslint.config.js` — `no-restricted-imports` для каждого клиентского слоя
(features остаются без widgets/pages; для pages из manifest добавлен отдельный
блок, разрешающий widgets и type-only server),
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

- FSD-03 закрыт в волне 12: route-страницы — адаптеры, логика — в features/app/widgets,
  серверные операции — в `lib/server/*-page.ts`. Вне волны остались только DRY-пункты
  (`DRY-*`), API-эндпоинты и `docs/PROJECT_MAP.md` (его таблицы с именами route-файлов
  не обновлялись в этой волне).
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
