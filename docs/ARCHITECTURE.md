# ARCHITECTURE.md — как устроен Hedgehog X

Документ объясняет **поведение системы** и границы слоёв. Перечень файлов и
контрактов — в [PROJECT_MAP.md](PROJECT_MAP.md); термины — в [DOMAIN.md](DOMAIN.md).

## 0. Резюме

Hedgehog X — SvelteKit-приложение (adapter-node) для аудиокниг, трансляций и
закрытого сообщества. PostgreSQL — источник истины; браузер держит контент и
личные данные в Dexie, аудио — в OPFS/CacheStorage. Главная, каталог, книга, том,
публичные страницы сайта, подписка, трансляции и админка рендерятся на сервере;
история/закладки/загрузки/настройки — клиентские. Плеер — глобальный runes-store
плюс singleton `HTMLAudioElement`; он же играет live/replay трансляции. Личные
мутации (включая прогресс трансляций) идут в компактифицируемую `syncQueue` с
владельцем через единый `syncEngine`. PWA кэширует страницы (с denylist) и аудио. Вход —
better-auth (Telegram OIDC, Discord), роли — `user|admin|author`, подписка —
ручная/Boosty через Telegram/Discord. Медиа — Cloudflare R2 с опциональным
media-proxy.

## 1. Топология

```text
┌──────────────────────────── Браузер (PWA) ────────────────────────────┐
│ Svelte 5 UI (SSR shell + hydration)                                   │
│   │ useDexie/liveQuery      │ audioStore        │ useSession()         │
│   ▼                         ▼                   ▼                     │
│ Dexie HedgehogDB       HTMLAudioElement     better-auth client        │
│ 14 stores              (URL/OPFS/blob:)     cookie + localStorage     │
│   │                         ▲                                        │
│   │ syncService (fetch)     │ downloadManager → OPFS                 │
│   │ broadcastProgressSync   │                                        │
│   ▼                         │                                        │
│ Service Worker: precache, pages-cache (denylist), audio-cache         │
└───────────────┬───────────────────────────────────────────────────────┘
                │ HTTPS: SSR HTML, /api/*
┌───────────────▼──────────────── Node (adapter-node) ──────────────────┐
│ hooks: seed, auth → locals, blocked accounts, rate limit, CSP, metrics│
│ /api/books, /api/user/sync, /api/analytics/listen, /api/client-errors   │
│ /api/user/delete, /api/broadcasts/**, /api/media, /api/metrics        │
│ /api/admin/**, /health, /robots.txt, /api/telegram/webhook            │
│ /api/link-preview, /api/chapters/[id]/..., /api/auth/*, /admin/**     │
│                         │ Drizzle / postgres-js                        │
└─────────────────────────┼──────────────────────────────────────────────┘
                          ▼
                PostgreSQL 18 (37 доменных таблиц + 4 auth)
                          ▲
     Cloudflare R2 (медиа) │ Umami │ Telegram Bot API │ Discord API
```

- Один Node-процесс; отдельного API-сервера нет.
- PostgreSQL — единственное серверное хранилище; R2 — только медиа.
- Telegram Bot API и Discord API проверяют подписку; Boosty напрямую не
  вызывается (только внешняя оплата и последствия в группе/роли).

## 2. Жизненный цикл запроса

1. **Сервер.** `hooks.server.ts`:
   - при старте (не при сборке) запускает `ensureDefaultBooks()`;
   - на `/api/books*` дополнительно ждёт seed;
   - для `POST /admin*` и `POST /api/admin*` проверяет `Content-Length`
     (≤520 МиБ) и rate limit 30/мин на IP;
   - `auth.api.getSession` кладёт `session/user` в `locals`;
   - если у пользователя `subscriptions.blocked_at`, удаляет его сессии и
     возвращает 403 для `/api/*` или 303 `/auth?blocked=1` для страниц;
   - для защищённых страниц без сессии — `303 /auth?from=...`;
   - `svelteKitHandler` обслуживает `/api/auth/*`;
   - после ответа добавляет security-заголовки и метрики.
2. **SSR.** Страницы с `+page.server.ts` читают Drizzle: главная, каталог,
   книга, том, about/community/support, профиль, подписка, трансляции,
   админка. Для книги/тома клиент дополняет Dexie, но SSR-данные приоритетны.
3. **Гидратация.** Dexie/liveQuery; `/books/[bookId]/+layout.ts` фоново
   вызывает `syncBookDetails`/`syncUserData`; root layout подписывается на
   сессию, синкает при входе и `online`, применяет зеркала из `site_settings`.
4. **Навигация.** View Transitions (pathname-only slide-up, без query-перезапуска);
   `afterNavigate` кэширует HTML в публичный
   `pages-cache` или, для авторизованных разделов, в `pages-auth-cache`.
   `/api` и `/auth` не кэшируются; auth-кэш чистится при logout/смене
   пользователя. При смене пользователя публичные страницы берутся из кэша,
   auth-страницы обновляются, уже сохранённые медиа не скачиваются повторно.
5. **PWA.** SW регистрируется вручную по URL с build-версией; навигация —
   cache-first с фоновым обновлением, таймаут сети 2.5 с; аудио, изображения
   и видео — CacheFirst.

## 3. Слои и границы

```text
routes/                 Pages: тонкие адаптеры (+page.svelte → feature-компонент,
                        +page.server.ts → реэкспорт $lib/server/*-page.ts), API (+server.ts)
lib/app/                client bootstrap: root-layout.svelte.ts, legacy-cleanup
lib/widgets/            audio-player, header, layout, volume-header, volume-chapters-tab,
                        volume-illustrations-tab, volume-bookmarks-tab,
                        volume-discussion-panel, ad-banner,
                        media-library-browser, broadcast-playlist-editor,
                        broadcast-program-panel
lib/pages/              зарезервирован под page-оркестраторы (см. scripts/fsd-pages.mjs)
lib/features/           сценарии: audio-player/model, services, client, offline-db,
                        downloads, theme, admin/ui, broadcasts (model/page-controller + ui),
                        settings, auth, offline-pages, notifications, profile, volume/ui, page-UI
lib/entities/           доменные модели: broadcast, chat, audio, analytics, moment,
                        notification, subscription, ad, donor, drive, volume, listening
lib/shared/             shared/ui (generic-примитивы), shared/lib, shared/constants,
                        shared/settings, shared/types
lib/server/             auth, db, broadcasts, subscriptions, site, storage, metrics,
                        *-page.ts (load/actions, вынесенные из route +page.server.ts)
```

- Подробная FSD-раскладка, направления импортов и остаточные долги — `docs/FSD.md`.
- `.svelte.ts` — только клиент/компоненты; не импортировать в server/SW.
- `lib/server/**` — не импортировать в клиент; типы схемы в клиенте — только
  через `typeof import(...)` (остаток FSD-06).
- `shared/lib/utils/**`, `entities/broadcast/domain.ts`, `entities/subscription/domain.ts`,
  `shared/constants/strings.ts`, `entities/analytics/stats.ts` — SSR/SW-safe.
- UI-примитивы — `$lib/shared/ui/<name>`; корневого barrel нет.
  Статусные примитивы — `$lib/shared/ui/{alert,spinner,status-badge}` (`Alert`,
  `Spinner`, `StatusBadge`), экспорт через `index.ts` каждого каталога.
- Границы слоёв проверяются `scripts/check-fsd-boundaries.mjs` + unit-тестом и
  ESLint `no-restricted-imports` (FSD-07). Только слой `pages` собирает widgets;
  page-level композиции из `features/**/ui` (включая admin UI) закреплены в
  `scripts/fsd-pages.mjs`.
- Tailwind-токены — основной способ стилизации; hex — брендовые иконки/поддержка.
  Семантика статусов в `src/routes/layout.css` (`@theme inline`): полные шкалы
  `--color-success-50..950`, `--color-warning-50..950`, `--color-info-50..950` —
  точные алиасы emerald/amber/sky; ошибка — `--destructive`. В компонентах
  используйте `text-success-*`/`bg-warning-*`/`border-info-*`, а не raw-палитру.
  Non-color токены: `--focus-ring-width/offset/color`, `--pressed-overlay`,
  `--pressed-scale`, `--gradient-support-boosty(-modal)`, `--gradient-support-gram`,
  `--gradient-cover-{live,scheduled,replay,paused}`.

## 4. Данные и контракты

### 4.1. Схема

- Контент: `books → volumes → chapters/illustrations`, версии
  `audio_versions → chapter_audio_versions`, моменты и тайминги `chapter_moments` (+ legacy `chapter_illustrations`), медиа-каталог `media_assets`, модерация `moment_submissions`.
- Активность и настройки: `listening_progress`, `volume_likes`,
  `chapter_likes`, `bookmarks`, `user_preferences`; ключи контента включают
  `version_id`. Настройки темы (`hedgehog_theme`) и свёрнутости сайдбара
  (`sidebar_collapsed`) дополнительно дублируются в cookie на родительском
  домене для мгновенного SSR между Main ↔ RU.
- Аналитика и ошибки: `listening_sessions`, `daily_listening_stats`,
  `app_error_logs`.
- Сайт: `site_pages`, `site_settings`, `translators`.
- Трансляции: `broadcasts`, `broadcast_messages`, `broadcast_chat_mutes`,
  `broadcast_listeners`, `broadcast_illustrations` (legacy),
  `broadcast_reactions`, `broadcast_views`, `broadcast_progress`.
- Подписки: `subscriptions`, `subscription_sources`, `subscription_events`,
  `donation_ledger`, `subscription_settings`, `subscription_price_changes`,
  `subscription_price_notices`, `user_crypto_wallets`.
- Auth: `user/session/account/verification`; роли `user|admin|author`.
- Durable server state (0081): `telegram_deliveries.lease_owner/lease_expires_at`,
  `telegram_message_deletions`, `drive_import_jobs`, lease-поля
  `broadcast_sticker_packs`, `ton_proof_nonces`, `presence_entries`.
- `chapters.published` — публичная видимость; по умолчанию false, seed и старт
  эфира выставляют true. API/SSR отдают только опубликованные.
- `volumes.published` — видимость тома; по умолчанию true (миграция 0057),
  новый том из админки создаётся `false`. Публичные API/SSR/каталог,
  sitemap, офлайн-манифест и API по главам учитывают флаг; admin/author
  могут открыть прямой URL черновика.
- ID — строки; закладки/сессии/трансляции — UUID. Полная схема — PROJECT_MAP §8.

### 4.2. API-стиль

- Плоские `+server.ts`, OpenAPI нет; ручная валидация.
- Ошибки — `json({error}, {status})`; 401/403/404/409/413/416/429.
- Auth — `locals.user`; гостю user/sync 401; broadcast media/chat — подписка.
- Кэш: book ETag, media 302/immutable/кэш, sitemap 1 час, health/user sync/
  broadcast progress — `no-store`.
- CSRF-токенов нет; Origin сравнивается с `url.host`/Host (X-Forwarded-Host — только при `HOST_HEADER=x-forwarded-host`), fallback Sec-Fetch-Site — только `same-origin`/`none` (`same-site` отклоняется из-за cookie на родительском домене).
- Rate limit — in-memory Map на процесс (см. §16).

### 4.3. ETag и 304

`syncBookDetails` хранит ETag в `book-etag:<id>` и шлёт `If-None-Match`.
Сервер считает weak SHA1 от JSON и отвечает 304; клиент тогда не трогает Dexie.
`Cache-Control: public, max-age=0, must-revalidate`.

## 5. Offline-first

### 5.1. Контент

`GET /api/books/[id]` → `syncBookDetails` → `hydrate` 5 таблиц:
book, volumes (по bookId), chapters/chapterAudioVersions/illustrations (по
volumeId) с удалением осиротевших. 304 — выход; ошибка — оставить кэш.
`hydrate('all')` с пустым входом без `allowEmptyPurge` — no-op.

### 5.2. Пользовательские данные

`syncUserData` сериализован; 401 → `clearSessionLocalState`, если был owner;
сеть/5xx → кэш остаётся; нет `userId` → не гидрирует. Политика:

- нет serverUserId — skip;
- другой owner — switch (clear data+queue, затем replace);
- same owner + pending — merge;
- same owner без pending — replace;
- guest + local — merge + consent (auto для `isNewUser`).

Logout/expiry/смена пользователя очищают личные данные, очередь и `syncOwner`;
signOut сначала флашит очереди (online). `blocked` аккаунт теряет сессии на
сервере.

### 5.3. Очередь и синхронизация между Main и RU

Единый клиентский движок (`syncEngine.ts` + `syncQueueCompaction.ts`) управляет
11 actions в `syncQueue`: `UPDATE_PROGRESS`, `UPDATE_BROADCAST_PROGRESS`,
`UPSERT_HISTORY`, `LIKE_*`/`UNLIKE_*`, `ADD_BOOKMARK`/`REMOVE_BOOKMARK`,
`UPDATE_PREFERENCES`, `LISTEN_SESSION`.

- **Компактификация при записи и перед отправкой:** на каждую сущность хранится
  1 актуальная строка (`chapterId+versionId` для прогресса, `session.id` для истории,
  `volumeId`/`chapterId+versionId` для лайков, `bookmark.id` для закладок, 1 строка
  на владельца для настроек, `broadcastId` для трансляций). `ADD_BOOKMARK` с флагом
  `createdOffline` при последующем `REMOVE_BOOKMARK` до отправки аннулируется целиком.
  `LISTEN_SESSION` одной сессии (`chapterId+versionId+startedAt+dateKey`) укрупняются
  до чанков `≤ 300 с` (потолок серверной валидации). Legacy-строки `UPDATE_PROGRESS`
  с массивом глав автоматически распаковываются.
- **Двухуровневое расписание и объединённый POST:** фоновые пульсы прослушивания
  (`progress`, `history`, `lastPlayerState`, `broadcastProgress`) уходят раз в 30 с
  (+ сразу на паузе/смене главы/`visibilitychange(hidden)`/`pagehide`/`beforeunload`
  с `keepalive`); дискретные действия (лайки, закладки, настройки) — с debounce 600 мс.
  Все пользовательские мутации объединяются в один `POST /api/user/sync` (батчи до 100
  записей на категорию); `UPDATE_BROADCAST_PROGRESS` уходит на `/api/broadcasts/[id]/progress`,
  `LISTEN_SESSION` — на `/api/analytics/listen` (работает и для гостей).
- **Устойчивость и конкуренция:** cross-tab Web Locks, CAS-проверка `timestamp` при
  удалении (правки во время in-flight запроса не теряются; для `LISTEN_SESSION` —
  аддитивное вычитание), изоляция permanent `4xx` по категориям (одна битая запись не
  роняет валидный батч), общий backoff с учётом `Retry-After` на `429`/`5xx`, строгое
  уважение `forceOffline` с автосбросом при выходе из него. Бейдж в шапке (`AppNavigation`)
  показывает счётчик только в офлайне, при ошибке или если запись ждёт > 35 с; в
  `/settings#sync` всегда видна вся очередь.
- UUID закладки сохраняется при синхронизации, перегенерация делается только при
  коллизии с чужим `user_id` (`bookmarkIdMap`). Офлайн-аудио (OPFS) и CacheStorage
  привязаны браузером к origin (Main и RU хранят их отдельно).

**Конфликты:** позиция главы — last-write-wins по клиентскому `updatedAt`
(`isCompleted` монотонен); настройки — по-полевые `fieldTimestamps` (передаются в
`preferencesUpdate`, чтобы офлайн-правка темы не перетиралась новым `lastPlayerState`).
Перед pull локальные мутации сначала флашатся. История прослушивания — append-only,
поэтому параллельные сессии обоих устройств сохраняются.

### 5.4. Аудио

Одна загрузка одновременно. При включённом «Через сайт» (`mediaProxyEnabled=true`)
URL медиа остаются `/api/media/*` и отдаются same-origin прокси. При выключенном
(`false`) они резолвятся напрямую в активный CDN-домен, fallback — только по
включённым зеркалам (активный CDN → резервное зеркало, без `/api/media` — иначе
302 на CDN без CORS даёт ошибки fetch). Сравнение хоста точное (hostname, не
substring), а ранее сохранённые `ru-dev-ru-files...`/`ru-ru-files...` чинятся в
`resolveMediaUrl`. Для SSR hostname берётся из request event (`getRequestEvent`),
поэтому ru-dev сразу выбирает `ru-dev-files`. При выключенном прокси hero-картинки
не получают `/api/media?w=` srcset/preload — используются оригиналы напрямую с CDN.
При включённом прокси `/api/media/home/*` поддерживает `?w=640|960|1440|1920&f=avif|webp`:
sharp ресайзит и кодирует вариант, результат кэшируется на диске; главная
отдаёт `<picture>`/`srcset` и preload только первого кадра.

Загрузка: резерв 50 МБ и жёсткий лимит 500 МиБ по фактически принятым байтам, `content-length`, поток в OPFS, `removeEntry` при ошибке,
статусы queued/downloading/downloaded/error. Имена — `opfsAudioFileName`: default
`chapterId` (обратная совместимость), версии — percent-encoded `~`.
`html-audio` ищет OPFS → legacy audio-cache → URL-кандидаты. Свичеры «Через сайт»
и включения зеркал в `/admin/content` автосохраняются (requestSubmit после change),
а успешная запись сразу применяет `configureMirrors/configureMediaProxy` на клиенте.
Для опубликованной multi-chapter записи downloadManager сохраняет Dexie
`broadcastReplays` (state meta, items, segments, чат, revision, savedAt, url, audioFiles)
и отдельную строку `downloads` с `kind: 'broadcast-replay'`: уникальные аудио
сегментов (chapterId+versionId) качаются тем же OPFS-путём с прогрессом/докачкой
по `completedAudioKeys`. При скачивании кэшируется HTML/data страницы replay;
в offline контроллер поднимает state и чат из снимка. Онлайн-ответ с другой
revision только помечает запись `stale` (без удаления файлов/снимка).

### 5.5. Service worker, offline-manifest и page cache

- установка SW не делает precache (iOS иначе десятки секунд не активирует worker);
- plain navigation fetch: cache-first только для страниц, помеченных как
  app-ready, фоновое обновление, таймаут 2.5 с; fallback: явная страница
  «Страница не сохранена» с кнопкой `/settings`, без редиректа на главную;
  ошибки Cloudflare 5xx не считаются страницей; app-ready означает, что HTML и
  ленивые `/_app/immutable/` чанки маршрута уже в Cache Storage — иначе
  гидратация падала и клиент бесконечно перезагружал страницу;
- `pages-cache` — публичные страницы; `pages-auth-cache` — авторизованные
  разделы, чистится при logout/смене пользователя; админка не кэшируется;
- auth-страницы в SW обслуживаются **network-first**: после OAuth гостевая
  HTML-копия не перекрывает авторизованную страницу; при смене пользователя
  auth-кэш дополнительно очищается из layout, после чего вызывается
  `invalidateAll()` для обновления данных текущего маршрута;
- `/api/offline/manifest` отдаёт все страницы, книги/тома/главы-метаданные,
  изображения, видео и аудио завершения тома; менеджер сохраняет их
  последовательно, первым — `/settings`;
- прогрев дополнительно вызывает `preloadData` для каждой страницы, чтобы
  закэшировать её route-чанки, и помечает страницу app-ready; `/settings`
  прогревается первым даже при паузе, чтобы из него можно было продолжить;
- app-ready guard действует и в принудительном офлайне: `pages-cache` пишется
  при каждой HTML-навигации, а cached-документ без чанков давал reload-loop.
  Исключения для `/settings` больше нет: он тоже требует app-ready. При
  включении офлайн-режима settings-обработчик кэширует HTML и **все** его
  `/_app/immutable/`-чанки (performance entries + Link + HTML, больше не
  обрезая список на 120), ждёт ack service worker, делает паузу 500 мс для
  durability CacheStorage в WebKit и только потом фиксирует localStorage;
  `pagehide`/`onDestroy`/AbortSignal отменяют включение, если страницу успели
  перезагрузить. Раньше switch показывался включённым до окончания укладки
  ассетов: reload в этот момент оставлял app-ready HTML без чанков — 503 при
  импорте — SvelteKit перезагружал страницу бесконечно;
- медиа-прогрев ходит через same-origin `/api/media/...?proxy=1`, а не через
  прямой CDN: no-cors CDN-ответ был opaque, браузер не отдаёт его Content-Length
  и начисляет ~7 МБ quota на ответ (482 картинки → ~3.4 ГБ, а прогресс показывал
  только ~2.8 МБ страниц). Ответ кэшируется под resolved URL рендерера без
  дублей; старые opaque-записи чистятся при prepare/activate, а медийные
  Workbox-маршруты не кэшируют opaque-ответы и не перехватывают `?proxy=1`;
- `layout.server` перед SSR применяет `configureMirrors`/`configureMediaProxy`:
  без этого серверный HTML ссылался на дефолтный prod CDN и не совпадал с
  URL прогретого кэша — после оффлайн-перезагрузки картинки получали 503;
- ссылка «Открыть настройки» в `offlineDocument` перед переходом выключает
  залипший force-offline (localStorage, offline-meta, postMessage SW): после
  активации нового SW страницы могли быть очищены, а флаг режима оставался;
- в установленном PWA на /settings есть переключатель «Офлайн-режим»: флаг хранится в localStorage и в offline-meta; SW не делает сетевых запросов, отдаёт только Cache Storage, а при промахе — 503/офлайн-страницу. Кнопка «Продолжить» при включённом режиме сначала предлагает его выключить;
- прогресс показывает текущий объект, количество, байты и ETA; кнопка
  «Продолжить» в баннере и ссылка на настройки возобновляют очередь;
- при смене пользователя обновляются только auth-страницы, кэш медиа не
  перекачивается; HEAD-проверки уже сохранённых файлов не выполняются;
- серверный redirect на `/auth` из SW пробрасывается в браузер, чтобы после
  logout защищённый URL не оставался в адресной строке;
- при возврате сети менеджер автоматически продолжает очередь без reload;
- audio CacheFirst, RangeRequests; image CacheFirst; video CacheFirst через
  same-origin media proxy;
- install `skipWaiting`, activate `clients.claim`;
- `/service-worker.js` отдаётся с `no-cache, no-store`, регистрация использует
  `?v=<build-id>`;
- при `offline` сохраняется SPA-навигация (без принудительной перезагрузки и
  остановки плеера): SW кэширует `/<path>/__data.json` по схеме network-first
  (таймаут 2.5 с → кэш, при `forceOffline`/offline — сразу кэш) в тех же
  `pages-cache`/`pages-auth-cache` с нормализацией пути, склейкой `nodes` и
  отдельным кэшем корневого `layout`-узла в `pages-auth-cache`; стартовая
  SSR-страница фоново прогревает свой `__data.json` после `onMount`; при
  переходе на некэшированную страницу в офлайне SW отдаёт 503 JSON и
  кэшированный корневой узел для `?x-sveltekit-invalidated=1`, чтобы внутри
  `+layout.svelte` рендерился офлайн-экран `+error.svelte` без перезагрузки;
  отдельного баннера «нет интернета» нет; safe-area учтена в header,
  mobile-menu и плеере.

### 5.6. Auth cache

`hedgehog_auth_session` хранит user + `{id,userId,expiresAt}`; token не
пишется и вырезается при чтении. 401/403 → очистка; сеть → кэш; `expiresAt`
проверяется по часам. Аккаунты — отдельный кэш.

### 5.7. Защищённые страницы и logout

- Центральный список `src/lib/shared/lib/protected-routes.ts` — `/notifications`,
  `/profile` (включая `/profile/moments`), `/broadcasts?create=1`. Прямой заход гостя
  серверный guard в `hooks.server.ts` отправляет `303 /auth?from=...`; для `/profile`
  тот же список отрабатывает client-fallback в root-layout после гидратации.
  SPA-переход с публичной страницы `beforeNavigate` отменяет и показывает модалку
  входа поверх текущей страницы, сохраняя `redirectTo` для возврата после входа.
  `/history` доступна гостю (локальная история очищается при logout).
  `/subscription`, `/settings` и `/downloads` доступны гостям (загрузки хранятся
  локально в OPFS/Dexie). `/admin/**` и `/api/admin/**` — 404 для не-админов.
- После logout `AppNavigation`/профиль/`/auth` выполняют переход, а корневой
  layout дополнительно не даёт остаться на защищённом маршруте.
- `signOut` очищает личные данные, очередь, owner и auth/page-cache; SW не
  должен отдавать старую auth-страницу после выхода.

### 5.8. Уведомления

- `notifications` — персональные записи `(user_id, kind, chapter_id, title, body,
href, image_url, dedupe_key, read_at)`. `kind`: `new_chapter` → вкладка
  «Обновления»; `proposal` → «Мои предложения»; `broadcast_official` /
  `broadcast_community` → «Трансляции»; категорийные prefs для трансляций —
  раздельные `broadcast_official_notifications` /
  `broadcast_community_notifications` (0072, legacy `broadcast_notifications`
  остаётся неиспользуемым); `payment` / `system` → вкладка «Важное»
  (подвкладки «Платежи» / «Системное»). `body` необязателен (nullable) —
  ручная форма админки умеет отправлять только заголовок. `dedupe_key` уникален для `(user_id, dedupe_key)`, повторная
  публикация идемпотентна. Fan-out `new_chapter` — при переходе главы/тома в
  published; части (`parent_chapter_id`) не уведомляют;
  `user_preferences.chapter_notifications` отключает только авто-обновления.
- Авто-напоминания об истечении Premium: фоновая `notifySubscriptionExpiry`
  (`runBackgroundWorkerTick`, `/api/cron/worker`) создаёт `payment`-уведомления
  за 3 дня до `subscriptions.manual_expires_at` и после истечения (окно догона
  7 дней). Учитывается `user_preferences.subscription_expiry_notifications`
  (default true), blocked/revoked/lifetime и активные Boosty-источники
  пропускаются. Dedupe — `subscription-expiry:<before|after>:<expiresAt ms>`:
  повторный тик и параллельные воркеры не дублируют, продление начинает новый
  цикл.
- `/notifications` — SSR-страница в духе Remanga: вкладки «Обновления»,
  «Трансляции», «Мои предложения», «Важное» со счётчиками только непрочитанных
  (`updatesUnread`, `broadcastsUnread`, `proposalsUnread`, `importantUnread`,
  `paymentUnread`, `systemUnread`; total-поля остаются для API), подвкладки «Платежи»/«Системное», select «Новое / Прочитанные»,
  кнопка «Прочитать выбранные» (disabled без выбора; отправляет только выбранные id
  текущей страницы) и кнопка удаления, меню «Прочитать все / К настройкам»,
  чекбоксы (включая выбрать все на странице), карточки с обложкой/книгой или
  иконкой типа и датой, пагинация. Пункт «К настройкам» ведёт на
  `/settings?section=notifications`. Badge в AppNavigation опрашивает
  `/api/notifications/unread-count`; API — `/api/notifications`
  (`filter=unread|read|all`, `category=updates|broadcasts|proposals|important`,
  `kind=payment|system`),
  `/api/notifications/read` (строго `{ids}` — 1–100 только выбранных или `{all:true}`;
  пустой запрос/`ids: []` → 400), `/api/notifications/delete`,
  `/api/notifications/settings` (объект настроек + legacy `enabled`).
- `/admin/notifications`: статистика по типам, ручная отправка важного уведомления
  (`payment|system`, первой категорией идёт «Системное»; `body` необязателен),
  аудитория «все / Premium /
  вечный Premium / без Premium / только мне / конкретный пользователь»
  (`resolveNotificationAudience` по `getSubscriptionSummaries`; конкретный
  пользователь приходит из `/admin/users` через пункт «…» →
  `/admin/notifications?user=<id>` и валидируется по `user`),
  примеры всех трёх типов (`sendExample`) с тем же выбором получателей
  (`resolveAdminRecipients`, пуск в `sendImportant`/`sendExample`), список рассылок
  по `dedupe_key` с удалением. Вкладка «Кнопки Telegram» хранит в
  `site_settings['telegram-buttons']` подписи четырёх слотов (open primary/RU,
  listen primary/RU) и четыре независимых флага (`primaryOpenEnabled`,
  `ruOpenEnabled`, `primaryListenEnabled`, `ruListenEnabled`); старые
  `primaryEnabled`/`ruEnabled` читаются как fallback.
  Вкладка сгруппирована по действиям «Открыть уведомление» / «Слушать» × двум
  зеркалам: флажок и подпись каждой кнопки стоят рядом, адреса зеркал выводятся
  один раз сверху.
  Авто-уведомления новых глав остаются в `chapterSave`/`volumeSave`.
  Ручная важная рассылка уважает `payment_notifications` /
  `system_notifications`; аудитория и настройка применяются вместе. Формы
  отправки/примеров/удаления используют `use:enhance` — без перезагрузки страницы;
  форма ручной отправки сохраняет получателя и поля (`update({reset:false})`).
  Примеры можно отправлять сколько угодно раз: каждый клик получает новый
  `dedupeKey` (`example:<key>:<uuid>` / `example-chapter:<id>:<uuid>`), а старый
  `unique(user_id,kind,chapter_id)` снят в 0069; реальные авто-уведомления
  по-прежнему дедуплицируются `dedupeKey = new_chapter:<chapterId>`.
  Страница теперь на вкладках «Рассылка / Примеры / Последние рассылки»;
  рассылки — `NotificationCampaignPage`: серверные поиск q (title/body/
  chapterTitle/dedupeKey), фильтр kind (включая новые виды), сортировки
  newest/oldest/most_read/least_read/largest/smallest/title, страницы по 15,
  прогресс прочтения и удаление. Удаление рассылки в транзакции отменяет
  pending-доставки Telegram, собирает `telegram_message_id` до каскадного
  удаления уведомлений и после commit пишет цели в durable
  `telegram_message_deletions` (их разбирает worker через `deleteMessage`).
- **Web Push.** `push_subscriptions` (endpoint уникален, p256dh, auth, user_id,
  user_agent, per-device `quiet` — 0076); VAPID (`VAPID_PRIVATE_KEY` — base64url P-256 scalar,
  `VAPID_SUBJECT`), публичный ключ выводится сервером. Клиент подписывается через
  `PushManager` в `/settings?section=notifications`; API
  `/api/push/subscribe` (allowlist хостов Apple/Google/Mozilla/Windows,
  переопределяется `PUSH_ENDPOINT_ALLOWLIST`) и `/api/push/unsubscribe`. Клиент
  шлёт стабильный `deviceKey` (SHA-256 fingerprint браузера: UA, platform,
  language, timezone, screen×DPR, hardwareConcurrency; хранится в
  `push_subscriptions.device_key`, 0070). При подписке старые строки того же
  `deviceKey` (и legacy-строки без ключа с тем же UA) удаляются, поэтому сброс
  кэша/новая endpoint-подписка не добавляет «устройство». Счётчик в настройках и
  `countPushSubscriptionsForUser` считают уникальные deviceKey (legacy — по UA);
  dispatch выбирает самый свежий endpoint на устройство.
  В push payload передаётся `icon` (обложка тома/книги для глав, fallback
  `/pwa-192x192.png`); SW резолвит URL в абсолютный и шлёт открытым клиентам
  `HEDGEHOG_PUSH`, после чего AppNavigation обновляет бейдж (и список на
  `/notifications`) без reload, в том числе у фоновой вкладки; polling 30 с
  обновляет уведомления независимо от `visibilityState` (broadcast-запросы —
  только видимые). `notificationBadge` применяет optional Badging API. В push payload входит
  `notificationId`: `notificationclick` в SW сначала делает POST
  `/api/notifications/read`, затем передаёт `HEDGEHOG_NOTIFICATIONS_READ` с
  `unreadCount` открытым клиентам. В `notifications/+page.svelte` переход по
  карточке сначала ждёт mark-read (modified-click не блокируется); `refresh()`
  с revision-guard не перезаписывает свежий счётчик старым in-flight GET, плюс
  идут focus/pageshow-обновления.
  `dispatchPushNotifications` вызывается после вставки новых уведомлений
  (`notifyNewChapters`, `createNotificationCampaign`): шифрование RFC8291
  aes128gcm + VAPID ES256 без внешней библиотеки (`push-crypto.ts`); заголовок записи
  `aes128gcm` не передаётся как AEAD AAD (RFC8188/http_ece), иначе webpushd Safari
  отбрасывает push с `decryption error`; concurrency 8,
  404/410 удаляют подписку. Настройки Push не синхронизируются между устройствами: включённый push — это
  наличие браузерной `PushSubscription` и строки в `push_subscriptions` (выключение
  удаляет строку и вызывает `PushSubscription.unsubscribe()`), а `quiet` хранится
  в `push_subscriptions.quiet` → payload `silent:true` и `Urgency: low`
  (best-effort на стороне браузера). Глобальные `user_preferences.pushNotifications` /
  `push_quiet` удалены в 0076; при миграции старые значения перенесены в
  `quiet`/подписки, а отключённые глобально подписки удалены. Остальные категории
  уведомлений (включая `telegramNotifications`/`telegramQuiet`) входят в общий
  `PREFERENCE_FIELD_KEYS` и синхронизируются через `UPDATE_PREFERENCES`,
  `field_timestamps`, GET `/api/user/sync` и событие
  `hedgehog:notification-preferences-synced` в открытой странице настроек.
  Service worker: `push` → `showNotification`; `notificationclick` → mark-read
  → focus/open вкладки. В обычной вкладке macOS Safari и на iOS OS игнорирует
  `showNotification({icon})` и рисует системную/иконку приложения (WebKit bug
  280162); кастомная иконка HEDGEHOG.INC возможна только в установленном Safari
  web app (Add to Dock / Home Screen), поэтому в настройках есть подсказка.
  Push есть; background sync нет.
- **Telegram-уведомления.** Те же уведомления, что создаются в in-app, дублируются
  ботом через таблицу-очередь `telegram_deliveries` (notification_id unique,
  chat_id, text, disable_notification, status, attempts, next_attempt_at, last_error,
  sent_at, telegram_message_id). Получатель — привязанный `account` provider `telegram-oidc`/`telegram`
  (chat_id = account_id), но только при `user_preferences.telegram_notifications`
  (по умолчанию false) и с учётом категорийных предпочтений. `telegram_quiet`
  передаётся как `disable_notification`. Очередь durable: `claimTelegramDelivery`
  в транзакции `FOR UPDATE SKIP LOCKED` переводит `pending`→`sending` с
  `lease_owner`, `lease_expires_at` (2 мин) и `attempts + 1`; строки того же чата
  ждут предыдущую `pending`/`sending`, а просроченный lease после падения воркера
  переиспользуется. Drain запускается enqueue-kick'ом, внешним
  `POST /api/cron/worker` и `scripts/worker.mjs` (OPERATIONS §7.1), без
  process-local таймеров. Глобальный интервал 45 мс
  (≈22 msg/s < Bot API лимита 30/s), на один чат 1.1 с; 429 уважает `retry_after`,
  возвращает строку в pending и глобально откладывает все pending-строки до
  `until`; 400/403 — terminal failed, сетевые ошибки — до 5 попыток с
  экспоненциальным backoff. Ошибочные/успешные строки хранятся для
  диагностики; `bot token` — `TELEGRAM_BOT_TOKEN`, ссылки строятся от `ORIGIN`.
  `telegram_message_id` (0077) заполняется из ответа `sendMessage`/`sendPhoto`
  (включая multipart-загрузку); успешный статус `sent` пишется условным UPDATE
  только для `sending` с тем же `lease_owner`. Если рассылку удалили во время
  отправки и строка исчезла (или стала `cancelled`), только что отправленное
  сообщение сразу ставится в durable-очередь удаления. Удаление рассылки в админке (`deleteNotificationCampaign`) в
  транзакции переводит pending в `cancelled`, снимает `chat_id` и
  `telegram_message_id` до `DELETE notifications` (FK cascade), затем пишет цели в
  `telegram_message_deletions` (unique `chat_id,message_id`) и будит drain;
  ошибки/отложенные 429 переживают рестарт, повторный воркер её не дублирует.
  `deleteMessage`: 4xx (кроме 429: уже удалено/старше 48 ч/бот
  заблокирован) пропускаются, 429 ждёт `retry_after`, сеть/5xx — одна короткая
  повторная попытка. Старые строки без id и сообщения старше 48 ч не удаляются;
  результат Telegram не откатывает удаление уведомлений. Пользовательский
  `deleteNotifications` Telegram-сообщения не трогает.
  Текст отправляется `parse_mode: HTML`: жирный заголовок с эмодзи по типу
  (📖 глава, 💳 платёж, ⚙️ система, ✅/❌ предложение, 📡 официальный эфир,
  🎙️ community), экранированные body; `link_preview_options.is_disabled`.
  Inline-кнопки строятся на enqueue и хранятся снимком в
  `telegram_deliveries.buttons` (0076). «Открыть уведомление» всегда ведёт на
  `/notifications` (не на `href` записи) и включается отдельно для primary/RU;
  для `new_chapter` есть отдельная строка «Слушать» со ссылкой
  `?ch=<chapterId>` (share-ссылка открывает нужную главу и запускает очередь),
  тоже с двумя независимыми флагами. Подписи и четыре переключателя — в
  `site_settings['telegram-buttons']`, дефолты
  «🌐 Открыть уведомление» / «🇷🇺 Открыть уведомление» / «🎧 Слушать» /
  «🇷🇺🎧 Слушать». Основной origin — `TELEGRAM_PUBLIC_ORIGIN` → `ORIGIN` →
  `https://APP_HOST`, RU — `TELEGRAM_PUBLIC_ORIGIN_RU` → `https://APP_HOST_RU`
  (dev: `ru-dev.hedgehog-inc.one`, test: `ru-test.hedgehog-inc.one`, prod:
  `ru.hedgehog-inc.one`); override нужен для local HTTP. Внешние/tg-ссылки не
  переписываются. Для строк, созданных до 0076 (`buttons IS NULL`), остаётся
  legacy fallback на `telegram_deliveries.button_url` (0073).
  Вложения: `telegram_deliveries.image_url` (0074); первая отправка качает
  изображение (16 КБ..10 МБ) и загружает multipart-ом через `sendPhoto`
  (caption ≤1024, HTML), полученный Telegram `file_id` хранится в
  `telegram_file_cache` по sha256 URL; следующие отправки этого изображения идут
  `sendPhoto` с `file_id` без повторной загрузки. При 400 от фото — text-only
  fallback, при 400 невалидном cached file_id — очистка и повторная загрузка.
  Картинки: обложка тома/книги для new_chapter, cover трансляции для
  start/reschedule/cancel, illustration submission для proposal.
  В настройках — переключатели Telegram +
  тихой доставки и официальная Telegram-иконка из auth-провайдера; без
  привязанного Telegram аккаунта переключатель disabled, а API отклоняет
  включение с 400.
- **Новые события.** При approve/reject заявки таймкода (admin moments) автору
  создаётся `proposal`-уведомление с результатом/комментарием и ссылкой
  `/profile/moments?status=approved|rejected` (dedupe
  `moment-proposal:<submissionId>:<decision>`). При фактическом старте
  трансляции (ручной `markBroadcastStarted` или lazy auto-start в
  `syncBroadcast`) создаётся `broadcast_community`/`broadcast_official`
  уведомление (dedupe `broadcast_started:<broadcastId>`) с ссылкой на эфир.
  Оба вида проходят через `createNotificationCampaign` → in-app + push + Telegram.
  При переносе (`scheduledStartAt` изменён в admin saveBroadcast/community
  updateBroadcast) — `broadcast_*` уведомление с dedupe
  `broadcast_rescheduled:<id>:<iso>`; при удалении ещё не начатой/незавершённой
  трансляции — `broadcast_cancelled:<id>` со ссылкой на `/broadcasts` (обложка
  остаётся referenced в R2, т.к. notifications.image_url учитывается в
  r2-orphans).
- **Системные события админов/сообщества.** `sendSystemNotificationToUser`
  создаёт system-уведомление (уважает `system_notifications`, идёт в push/TG)
  после действий админки пользователю: роли/автор/разработчик/переводчик,
  whitelist/blacklist таймкодов, выдача/корректировка срока/баланса/дата,
  отзыв/восстановление/блокировка/разблокировка, проверка источников,
  удаление доната. Мут/размут в host API — system-уведомление цели с причиной и
  сроком. После изменений donation ledger (grant amount, admin adjust/delete, TON scanner)
  и listening-статистики (`/api/analytics/listen`) сравниваются снимки верхней
  десятки всех трёх публичных топов — донаторов, слушателей и серий. Уведомление
  («вошли», «поднялись», «опустились», «вышли из топ-10») отправляется только
  тем, чьё место изменилось и кто входит в первую десятку или только что её
  покинул; для этого есть отдельный свитчер `leaderboardNotifications`
  (независимый от `systemNotifications`, в push/TG идёт через обычный
  `createNotificationCampaign`; снимок — `leaderboard-rank-notifications.ts`).
- **Настройки.** `/settings` — двухколоночный Remanga-подобный layout: профиль
  (показывает id пользователя, не email) и меню разделов слева, активный
  `?section=audio|network|storage|sync|notifications` (старый `#sync` маппится в
  sync) — справа. Контейнер/grid имеют `w-full`: ширина контентной колонки не
  зависит от выбранного раздела (раньше flex-элемент с `mx-auto` сжимался по
  контенту). Гость видит CTA войти в уведомлениях;
  компонент `NotificationSettings` даёт переключатели push/quiet, Telegram/quiet,
  новые главы, мои предложения, отдельно официальные/community трансляции,
  изменения в топ-10 (донаты, прослушивание, серии) и платежи/системное с оптимистичным сохранением и обработкой permission.
  Для Telegram используется `TelegramIcon` из `ui/brand-icons` (тот же, что в
  кнопке входа). После
  успешной подписки браузер зависит от permission; `navigator.serviceWorker.ready`
  ждётся только в браузере.

## 6. Плеер

Три слоя: `audioStore` (состояние), `htmlAudio` (DOM/OPFS/cache/URL),
`AudioProvider` (мост событий, прогресс, sleep, mediaSession, wake lock,
broadcast heartbeat/progress).

- Очередь из глав тома; `startTime` из прогресса.
- Space — один обработчик; retry — provider (1/2/4 с, до 3); persist — по
  изменениям и 5 с; sleep проверяется до repeat; undo seek 6 с.
- Seek-шкала (`AudioSeekSlider`) на pointer events: обычный drag идёт по X;
  при движении вверх больше 14 px включается точная перемотка (zoom до ×16),
  X-смещение делится на zoom, tooltip показывает время, момент и ×N, на треке —
  окно диапазона. Во время pointer-drag (iOS touch) marker пересчитывается по
  позиции пальца, note и время показываются и при `isDragging` (раньше note была
  только на hover, а iOS hover не имеет). Работает на desktop и touch/mobile;
  отпускание завершает seek.
  Most Replayed: для обычной главы (не broadcast live/replay) над полосой
  рисуется SVG `viewBox 0 0 1000 100` (`preserveAspectRatio=none`) с 100 точками,
  кубическими `C`-сегментами (без `L`) и линейным белым градиентом; путь замкнут
  по `y=100`, обёртка absolute `bottom:calc(100% + 10px)` (отступ 10px от
  полосы) с `pointer-events:none`.
  В покое график скрыт (`opacity:0`, scaleY0.6); при наведении или drag на
  таймлайн появляется opacity1 + scaleY1. Тултип — top-layer
  `popover="manual"` fixed (не клипается overflow/transform в Safari),
  показывает таймкод, маркер-пик «Самый прослушиваемый момент» при score≥0.85.
  Hover-состояние держится на mouseenter/mousemove/mouseleave без
  геометрического threshold, поэтому рост полосы не вызывает Safari-дрожание.
  Для отступа 10px при наличии heatmap root получает `pt-[30px] -mt-2.5`;
  в drawer его обёртка имеет `min-h-[54px]`, поэтому асинхронный ответ
  most-replayed не сдвигает центрированный stage. `GlobalPlayer` запрашивает
  `/api/chapters/[id]/most-replayed?versionId=...` (только не-broadcast track) и
  прокидывает `mostReplayed` в оба SeekBar. Маркеры шкалы — единый
  `combinedSeekMarkers` (моменты из `chapter_moments`, включая иллюстрации, плюс
  закладки); отдельные `broadcastTicks` из `scheduledArtworks` удалены как дубль.
  `scheduledArtworks` остаются источником смены активной иллюстрации.
- Broadcast track: `broadcastId/broadcastLive`; live стартует с текущего края,
  replay — с серверного прогресса; позиция сохраняется в
  `broadcast-progress:<id>` (Dexie) и `broadcast_progress` (сервер). Для
  трансляций сообщества позиция берётся из host-override и обновляется
  ведущим; пауза ведущего останавливает слушателей, seek догоняется poll'ом.
  Управление — в существующем плеере: ведущему разблокированы play/pause,
  seek, перемотка, скорость и закладки; иллюстрации — через штатный свитчер
  «Тайминг». Слушатель видит read-only прогресс с закладками ведущего и может
  только локально остановить/продолжить с текущей позиции ведущего. Program
  bar показывает маркеры всех items (`broadcastProgressMarkers`: закладка,
  момент, иллюстрация) с подсказкой главы/маркера/подписи; вся панель
  закладок ведущего — по программе. Во время drag range bar шлёт
  `broadcast:program-preview`: pageTimelineTime, текущая глава «Программы»,
  Stage и момент-панель обновляются до отпускания, затем commit seek. На
  desktop вкладки «Чат/Инфо/Закладки» (закладки — только ведущий), завершение —
  в шапке чата; на mobile завершение — во вкладке «Инфо». Выбор вкладок
  сохраняется в query: `?tab=` (desktop/portrait), `?ltab=` (landscape), список
  трансляций — `?scope=`.
- Broadcast safe-area: `.broadcast-shell` вычисляет высоту как `var(--app-height) − header − in-flow player`
  через CSS-переменные; mobile header (`py-3` + controls + border + `env(safe-area-inset-top)`) и
  GlobalPlayer (`4rem + env(safe-area-inset-bottom)`) учтены. В expanded/≥lg верхняя safe-area
  добавляется padding'ом и сдвигает absolute-вкладки/кнопки; без in-flow плеера снизу
  резервируется `env(safe-area-inset-bottom)` (composer и replay-панель над home indicator).
  В маленьком landscape fixed-плеер не вычитается из высоты flow. Проверено CDP
  `Emulation.setSafeAreaInsetsOverride` на 390×844, 820×1180, 844×390 и desktop.
- Broadcast progress fixes (wave 8): `BroadcastProgramSeekBar` держит optimistic
  `pendingProgramTime` после commit, пока `programTime` не догонит цель (4 с fallback),
  поэтому live-перемотка не откатывается на старую позицию; `hostAction` инкрементит
  `hostPlaybackEpoch`, и устаревший poll не подменяет `currentItemId`/playback после
  seek. Tooltip вынесен в top-layer `popover="manual"` (`position: fixed`, координаты от
  `getBoundingClientRect`, viewport-clamp) и больше не зависит от
  `getComputedStyle.pointerEvents`/overflow предков (Safari). В mobile landscape
  (≤1023px) fixed `.global-audio-player` получил `overflow: visible`, иначе верхняя
  граница обрезала маркеры и 12px курсор полосы.
- Broadcast program (legacy + mobile): `broadcast_items`/`broadcast_timeline_segments` — источник программы. Миграция 0079 автоматически создаёт item из legacy `broadcasts.chapter_id` (с учётом version audio) и закрытые segments для завершённых официальных эфиров без segments; `current_item_id` заполняется при null. Это чинит восстановленные снапшоты, где 0058 уже «применена», но item отсутствовал. Верхняя карточка программы не дублирует «все главы программы» (остаются elapsed KPI и `Прослушано X из Y`).
- Pointer/touch reorder программы: ручки глав/томов имеют `touch-action:none`; touch/pen начинают pointer-drag (capture + elementFromPoint по `data-program-item-id` / `data-program-volume-key`), mouse остаётся на HTML5 DnD. Допустимость (current/heard/чужой том) та же; стрелки остаются fallback. Реакции: выбранная `myReaction` показывается первой и в пикере (`reactionEmojisSelectedFirst`), и среди активных плашек (`activeReactionsSelectedFirst`), остальные — в админском порядке/по count.
- Root layout: heartbeat каждые 10 с, пока live играет; проверка удаления
  `GET /status` каждые 5 с, 404 → остановить и очистить.
- UI repeat/shuffle/queue и мобильной громкости нет. `mediaSession.setPositionState`
  синхронизирует позицию; `pagehide` (закрытие/уход со страницы, не просто
  фон) ставит аудио на паузу и очищает metadata/positionState/playbackState.
  `htmlAudio` держит `<audio hidden>` в DOM: iOS WebKit снимает Media Session
  при закрытии PWA. `visibilitychange` намеренно не паузит — фоновое
  прослушивание сохраняется; на `pageshow` после bfcache metadata возвращается.
  В teardown снимаются action handlers.
- iOS standalone height: pre-paint класс `ios-standalone` по `navigator.standalone`;
  `--app-height: 100dvh`, а в standalone — `100vh` / `100lvh`. На cold start iOS
  отдаёт заниженный dvh (без top safe-area), из-за чего главная (внутренний
  scroll) теряла ~60pt снизу и sticky-плеер уезжал вверх. На `--app-height`
  переведены body, app-shell, fullscreen drawer, обложка и broadcast shell.
  `min-h-[54px]` у drawer-SeekBar и резерв под кнопку «Моменты» не дают stage
  дёргаться после асинхронной загрузки; notice-баннер позиционируется absolute.

## 7. Авторизация, роли, подписки

### 7.1. better-auth

- drizzleAdapter; email/password off; additionalFields: telegram/discord
  avatar/username, role (input:false), includeInStats.
- Discord: scope `identify email guilds.members.read`, mapProfileToUser,
  overrideUserInfoOnSignIn.
- Linking: enabled, allowUnlinkingAll false, allowDifferentEmails true,
  trusted providers, updateUserInfoOnLink.
- Session create: before — отказ, если `blockedAt`; after — avatar hook и
  отложенная (750 мс) проверка источников подписки.
- Telegram: OIDC, `claims.id` проверяется на null/NaN; IPv4-first и retry
  сетевых ошибок к telegram.org.
- Secret ≥32; cookie cross-subdomain по env.

### 7.2. Вход

`/auth` → `signIn.social` → provider → `/api/auth/callback/{provider}` →
user/account/session → cookie → `locals` → `useSession` cache. `from`
проходит `safeInternalPath`; ошибки — модалка; после удаления — signOut → `/`.

### 7.3. Роли

- `user` — обычный.
- `admin` — полный доступ.
- `author` — те же права, что у admin, включая `/admin/users`,
  `/admin/subscriptions`, `/admin/notifications`, роли/автора, финансы, блокировки,
  рассылки и R2; `includeInStats=false`, его статистика исключается из
  админ-аналитики.
- `/admin/**` и `/api/admin/**`: гость и обычный `user` получают 404 (без
  redirect, 401 или 403); `admin`/`author` — доступ. `/admin/**` отдаёт
  `requireAdminLayout` → существующий `+error.svelte` (тот же 404-экран, что
  для неизвестного URL), клиентский root-layout не уводит `/admin` на `/auth`;
  `/api/admin/**` скрывает hook-level JSON 404 по
  `isAdminApiSurface`.
- Admin-gated `/api/presence` GET, `/api/metrics` и `/api/cron/worker` без
  admin-сессии и без валидного Bearer-токена также отвечают 404.
- `requireAdmin` и `requireFullAdmin` — только admin/author; иначе 404.

### 7.4. Аккаунты

`useAccounts` list/link/unlink/delete; offline-кэш; запрет отвязки последнего.
Удаление аккаунта: транзакция удаляет сессии/user, обнуляет `admin_user_id`/
`updated_by`, обезличивает аналитику и донаты, чистит cookie.

### 7.5. Подписки

**Модель.** Одна `subscriptions` на user: `manual_expires_at`, `is_lifetime`,
`revoked_*`, `blocked_*`. `active = !blocked && !revoked && (lifetime ||
manual_expires_at > now || telegram.active || discord.active)`.

- **Boosty-источники:** Telegram-группа (`getChatMember`, webhook
  `chat_member`) и Discord-роль (`DISCORD_GUILD_ID`,
  `DISCORD_SUBSCRIBER_ROLE_IDS`; бот или OAuth `guilds.members.read`).
  Ошибка проверки сохраняет прежний active и `last_error`.
- **Ручная выдача:** 7 ₽ = 1 день по умолчанию; сумма → floor(amount/price);
  продление от `max(now, expiry)`; максимум 36 500 дней/1 000 000 ₽; каждое
  изменение — `subscription_events`. `idempotencyKey` ручной выдачи хранится
  в `subscription_events` и уникален в рамках user/type: повтор возвращает
  исходный результат, чужой ключ его не переиспользует.
- **Новые пользователи:** `subscription_settings.auto_grant_new_users`;
  после создания user выдаётся `auto_grant_days` (1–36 500) дней. Настройка
  меняется в `/admin/users`, применяется только к новым регистрациям.
- **Revoke/restore:** остаток замораживается, restore возвращает.
- **Block:** замораживает остаток, удаляет сессии; login отклоняется. Ошибка
  проверки blocked не кешируется и закрывает доступ (503), а не пропускает.
- **Цена:** `subscription_settings.price_per_day` (после первого изменения;
  до него — env/default 7). Смена `new/all`: для all остаток пересчитывается
  `remainingMs * old / new`, lifetime не меняется; создаются notices.
- **Донаты:** `donation_ledger` — неизменяемый, `idempotency_key UNIQUE`,
  `user_id` SET NULL, `donor_key` остаётся. Revenue — только ручные донаты.
- **Проверки:** после логина (session.create.after), вручную на
  `/subscription` (cooldown 20 с), в админке.
- **Доступ:** подписка не блокирует книги; она нужна для трансляций/чата и
  закрытого сообщества. Admin/author имеют доступ всегда. Создание и
  управление community-эфиром требуют активной подписки; кнопка создания
  показывается и без неё, но открывает баннер с CTA.
- **Premium-аватар:** единый `UserAvatar` получает `premium` из `summary.active`
  (а не из сырого `isLifetime` или `hasBroadcastAccess`) и `premiumLifetime` из
  `summary.active && summary.isLifetime`: lifetime — золотая рамка и бейдж `∞`,
  обычный активный premium — зелёная рамка и корона. Для блокированных и
  отозванных подписок бейджа нет. `DonorsPodium`/`DonorsRankedList` не рисуют
  своих бейджей и получают `premiumUserIds`/`premiumLifetimeUserIds` из
  `donors-page` (`leaderboardPremiumIds`); остальные списки — батчево через
  `getSubscriptionSummaries` / `getBroadcastSubscriptionFlags`.
- **Истёкшая подписка:** `summary.expiredAt` содержит последнюю дату
  окончания; если записи уже нет, используется последняя дата из
  `subscription_events`; `/subscription` показывает дату/время и остаток
  донатов, если его не хватает на день.
- **Баланс и дни:** доступный баланс = донаты − ручные amount-гранты −
  `balance_charge`; `/subscription` превращает баланс в целые дни вперёд
  от текущего момента по текущей цене. Конвертацию запускает POST-action
  `?/processBalance`, который клиент вызывает после открытия страницы
  (GET-load и hover-предзагрузка в БД не пишут). Старый срок и простой не оплачиваются:
  период начинается с `now`. Остаток меньше дня сохраняется. При блокировке
  или отзыве списания не создаются, баланс остаётся; после разблокировки
  отсчёт начинается с текущего момента.
- **История:** пакет дней сохраняется одним событием `subscription_events`
  типа `balance_charge` с количеством дней, суммой и границами срока.
- **Топы (`/donors`):** вкладки `?tab=donations|listening|streaks` — донаты,
  прослушивание и серии. Донаты агрегируются из `donation_ledger` (период
  `?period=all|month`); прослушивание — сумма `daily_listening_stats.total_seconds`
  за всё время; серии — текущий стрик прослушивания (при равенстве — рекорд).
  Во всех строках показываются часы прослушивания и серия;
  `show_in_donors_list=false` скрывает пользователя из всех трёх топов.
  Включается флагом `site_settings.features.donorsPageEnabled` в `/admin/site`
  (при выключении отдаёт 404 обычным пользователям, админ видит предпросмотр);
  размер топа — `features.donorsLeaderboardLimit` (1–1000) или режим
  `donorsLeaderboardUnlimited` (все видимые донатеры, жёсткий потолок 1000
  агрегатов);
  приватность (`show_in_donors_list`, `show_donation_amount` default false)
  настраивается пользователем через `POST /api/user/privacy` в `/profile`.
  -- **Модуль рекламы (`src/lib/widgets/ad-banner/*`, `AdSlot.svelte`):** настройки в
  `site_settings.ads`, вкладка «Реклама» в `/admin/site`. Три блока
  (`catalog_top`, `book_below_volumes`, `volume_below_chapters`), провайдеры
  `custom` (свои баннеры с весом), `yandex_rtb` и `external_iframe`, скрытие
  для подписчиков/админов. У каждого блока своё расписание (Москва): даты
  начала/конца, дни недели и окно времени, в том числе через полночь; вне
  окна слот не рендерится. Высота фиксирована (112 px по умолчанию), поэтому
  вёрстка не прыгает. Баннеры поддерживают изображения/GIF и видео (MP4/WebM);
  в админке — визуальный редактор: текст, кнопка и ссылка правятся кликом прямо
  в баннере, медиа выбирается кликом по области (выбор/загрузка через R2).

## 8. Аналитика

- `listeningTracker`: активное время, heartbeat 30 с (≤300 с); все heartbeat
  одного непрерывного прослушивания сохраняют исходный `startedAt`, а flush —
  только на pause/конец трека/выгрузку (смена вкладки/приложения сессию не
  завершает); offline → `LISTEN_SESSION`; батч.
- `/api/analytics/listen` объединяет heartbeat-куски по ключу
  (user, chapter, version, startedAt): `listenedSeconds` суммируется в одну
  строку, `sessionsCount` растёт только для новой логической сессии
  (`UNIQUE NULLS NOT DISTINCT` + upsert).
- `POST /api/analytics/listen`: частичный приём, 60/мин, batch ≤100,
  ≤120 анонимных сессий в час на IP (атомарная квота в PostgreSQL), только
  опубликованные главы и существующий versionId, окно startedAt. Дневной
  кредит `listening_daily_credits` ограничивает вклад listener/chapter/day;
  insert session + upsert daily stats и `listening_heatmap_buckets` в одной
  транзакции.
- Most Replayed: heartbeat (только обычная глава) передаёт `segments`
  `{startSeconds,endSeconds,weight}` (≤500): `listeningTracker.tick` берёт
  позицию/длительность из audio-provider; forward-прослушивание весит 1,
  попадание в уже услышанный диапазон — 2/3×, перемотка назад даёт
  boost-отрезок 3× в точке возврата. Offline queue/compaction/кас сохраняют
  segments. Сервер делит duration версии (fallback `chapters.duration_seconds`)
  на 100 равных bucket 0..99, считает `weight = overlapSeconds × weight` и
  атомарно upsert'ит в PK (chapter,version,bucket). `has_heatmap_data`
  отмечает сессии с позиционными данными; порог — 5 таких сессий, иначе API
  отдаёт `buckets:null`. Нормализация min-max в 0..1 (плоский график → 0).
  `GET /api/chapters/[id]/most-replayed?versionId=` отдаёт `{buckets,sessionCount}`
  с проверкой published/volume visibility.
- `buildDailyStatId` — 34 символа для default (4 части), 42 для именованной
  (5 частей); не хардкодить длину.
- Админ-аналитика: прослушивания, 30 дней, top-5, 10 сессий, unique listeners
  (исключая авторов с `includeInStats=false`) + лайки глав и томов +
  revenue/donations из
  `donation_ledger` (всего/30 дней/донатеры/последние).
- Umami опционален.
- Стрики в профиле: посещения — distinct `user_visit_days` (layout пишет день
  захода авторизованного пользователя по Москве, idempotent upsert); главы —
  union дат из `daily_listening_stats`, `listening_sessions.started_at` и
  `listening_history.started_at/ended_at`, чтобы старые/офлайн-прослушивания не
  терялись. Для исторических данных есть идемпотентный backfill дней активности
  (`scripts/backfill-activity-days.ts`): регистрация, сессии, прослушивания,
  лайки/закладки, донаты, трансляции, чтение уведомлений, настройки, push и т.п.;
  дни раньше регистрации аккаунта и future отфильтрованы. Текущий стрик жив, если
  последний активный день сегодня/вчера; хранится самый длинный стрик и его период.
  Блок «Моя статистика» в профиле показывает места в трёх топах за всё время
  (донаты, прослушивание, серии) и свичер деталей: часы, серии, сумма донатов.
- Онлайн: `presence_entries` в PostgreSQL (TTL 30с, heartbeat 20с с страницы/плеера,
  poll админки 15с; строки старше TTL удаляются, таблица ограничена 5000 записей).
  Идентификатор — `locals.user.id` или HttpOnly-cookie `hedgehog_presence_id` +
  clientId вкладки; трек `{title,kind,isPlaying}`. Вход пользователя удаляет
  свежие анонимные записи того же cookie. `GET /api/presence` только
  admin/author: summary и зарегистрированные online; админ-фильтр `?online=1`.
  Присутствие общее для рестартов и инстансов.

## 9. Админка

- `/admin` — counts + активные подписчики + recent books; «Аудио глав» =
  `chapters` + `chapter_audio_versions` (текущие и архивные озвучки), лайки =
  `chapter_likes` + `volume_likes`.
- `/admin/content` — книги/тома (свичер `published`)/главы (`published`)/версии/иллюстрации и «Таймлайн главы» (`ChapterTimelineStudio` с встроенным плеером и привязкой моментов к `chapter_moments`); masonry R2-пикер, media lightbox, поиск, SQL-пагинация по 50 при >100 главах/иллюстрациях; явная кнопка «Сохранить» (`dirtyForm` + `Ctrl/Cmd+S`) для модальных/сложных форм;
  у тома может не быть номера (`volume_number NULL`), публичный номер
  отделён от `sort_order`; `badge_label` — необязательный бейдж;
  URL хранит выбранные книгу/том/таб, поиск и сортировки;
  выбранная книга/том автоматически подскролливаются в горизонтальном списке;
  удаление книги/тома/главы/архивной версии — с обязательным чекбоксом
  «Я понимаю, что действие необратимо»; для тома/главы дополнительно
  опциональный чекбокс «также удалить файлы из R2» (off по умолчанию).
  Кнопка «Импорт из Google Drive» в шапке глав открывает `DriveImportDialog`.
  Публичная папка читается сервером через `_DRIVE_ivd` (без OAuth/API key),
  скачивание — `drive.usercontent.google.com/download?...&confirm=t` с Range/HEAD
  проверками; URL/id валидируются, чужие редиректы запрещены. Файлы потоково
  (части 8 МиБ) идут в R2 через `createMultipartUpload`/`uploadMultipartPart`/
  `completeMultipartUpload` без буфера всего файла; новые главы создаются
  `published=false` (`durationSeconds=0`), существующие обновляются только по
  явному выбору и только аудиополя. Job-статус — durable `drive_import_jobs`
  (items JSONB, lease 2 мин с heartbeat 30с, один queued/running на владельца
  partial unique index) + poll `/api/admin/drive/import/[jobId]`; после рестарта
  queued или просроченный running забирает worker, незавершённые downloading/saving
  пункты возвращаются в pending, done сохраняются; при ошибке multipart обрывается, свежий
  R2-объект/строка медиатеки откатываются, старое аудио удаляется только
  через `deleteUnusedStorageMedia`. Один Drive-листинг = до 50 элементов
  (`truncated` предупреждает); текущие папки укладываются в одну страницу.
- `/admin/media` — медиатека R2: коллаж (masonry) и список, поиск по имени/alt/тегам/ключу, фильтры по типу/папке/использованиям, SHA-256 дедупликация, индексация R2 ↔ `media_assets`, редактирование метаданных и безопасная очистка неиспользуемых объектов (`scope=user_uploads|all`).
- `/admin/moments` — модерация предложенных пользователями таймкодов и привязок иллюстраций (`moment_submissions`: `pending`/`approved`/`rejected`) с аудио-предпрослушкой и 1-click белым/чёрным списком (`user.timecode_access`).
- `/admin/broadcasts` — создание эфира на главе, расписание (вводится и
  показывается в локальном часовом поясе пользователя с фолбэком
  `Europe/Moscow` на SSR/без JS, в БД хранится UTC), флаги
  `saveRecording/publishAfterEnd/chatEnabled`, старт (публикует главу),
  конец (автопубликация), publish, delete, статистика. Эфиры сообщества
  (`host_user_id`) видны здесь же; админ может завершить/удалить любой.
  Список пагинируется на сервере (25 на страницу, `?page=`), поиск и фильтр
  статуса применяются до пагинации, счётчики считает SQL по всему результату.
  GET-load не вызывает `syncBroadcast`: ленивые переходы статусов запускает
  явный POST-action `?/syncBroadcasts` (или cron через `syncDueBroadcasts()`);
  библиотека глав для пикера собирается одним join-запросом.
- `/admin/users` — роли, автор, includeInStats, подписка (grant/revoke/
  restore/block/check), цена дня, донаты, developer/translator.
- `/admin/users/integrations` — статус Telegram/Discord, webhook.
- `/admin/site` — about/support/community, переводчики, соцсети, поддержка,
  feedback URL, флаги доступа к трансляциям (`broadcastViewAll`,
  `broadcastCreateAll`). В support-настройках есть свичеры
  `broadcastBoostyEnabled`/`broadcastCardsEnabled` («Показывать на трансляции»).
- R2 pipeline: лимиты из `site_settings.uploads` (дефолт 15/500/100/25 МиБ), magic bytes, WebP/blurhash/theme,
  prod fail-fast, delete из content/broadcasts, library list/upload.
  При каскадном удалении тома/главы с `deleteFiles=true` URL затронутых медиа
  проверяются по books/volumes/chapters/chapterAudioVersions/illustrations/
  broadcasts и удаляются только неиспользуемые (`removeUnreferencedMedia`);
  без флага файлы сохраняются.
- Ограничения: файлы медиа загружаются буфером в память без транскодинга;
  списки `/admin/users` (по 25) и `/admin/content` (>100, по 50) пагинируются.
- `/admin/errors` — журнал дедуплицированных серверных и клиентских ошибок (`app_error_logs`).

## 10. Трансляции

- `broadcastKind`: scheduled (нет startedAt), live (startedAt + duration),
  ended (endedAt без publish), published (endedAt + publishedAt).
- `startBroadcast` ставит startedAt и `chapters.published=true`;
  `endBroadcast` ставит endedAt и (если saveRecording+publishAfterEnd)
  publishedAt; иначе запись недоступна; delete удаляет.
- Список `/broadcasts` — публичные live/published. Деталь доступна, но
  media/чат требуют входа; по умолчанию нужна активная подписка (или
  admin/author), а `featureSettings.broadcastViewAll` открывает просмотр
  и чат всем авторизованным. Создание community-эфира аналогично
  регулируется `broadcastCreateAll`. Гость видит CTA.
- Scheduled-деталь рендерит тот же layout, что live: обложка/иллюстрации,
  чат и плеер; вместо кнопки Play — countdown. В момент старта клиент
  синхронизирует state и пытается включить аудио автоматически (если браузер
  блокирует autoplay — остаётся Play).
- Аудио — та же глава; live синхронизируется по `startedAt/serverNow`
  (коррекция при дрейфе), replay — по серверному прогрессу; live всегда с края.
- Чат: live/replay с chatEnabled; для scheduled открывается за 1 час до старта;
  500 символов, 5/10 с (+ настраиваемый slow-mode 0–60 с), allowlist
  Telegram/Boosty/Discord/сайта; reply, tagged illustrations (раскрытие в
  `ImageLightbox` с учётом спойлеров и zoom OG-картинок), реакции из
  `broadcast_reaction_emojis` (7 быстрых + раскрываемый пикер), нельзя реагировать
  на своё; модерация (soft-delete с обновлением у слушателей, очистка всех
  сообщений пользователя, мут 5м/15м/до конца эфира, закрепление сообщений);
  page 30. Удаление — через подменю «выбранное / все сообщения пользователя»,
  purge подтверждается в самом меню; есть «Выбрать» и multi-select с нижней
  панелью (счётчик, копирование, удаление). Время сообщения — фактическое `createdAt`; ПКМ/меню
  (и три точки на touch) — реакции, reply, копирование, pin/mute/purge,
  edit/delete своего сообщения до `ended_at`, три времени (отправлено / эфир /
  глава). Правка PATCH пишет `edited_at`, live-поллинг догоняет её через
  `editedAfter`. Вложения-моменты (`tagged_moment_keys`) и иллюстрации
  показывают том/главу/оба времени. Emoji-only/стикеры/GIF рендерятся без пузыря;
  emoji-only получают размер по количеству эмодзи, набор стикера не подписывается.
  TGS-стикер сохраняет Lottie-инстанс между polling-обновлениями с тем же URL:
  пересоздание на границе цикла давало пустой кадр на время перезагрузки.
  Emoji picker — поиск, «Недавние» только из отправленных, табы «Эмодзи /
  Стикеры / GIF», вертикальные ленты категорий и наборов с scroll-to-section;
  на <1024px picker заменяет блок чата, на десктопе — popover. Редактирование —
  через input чата с баннером и подписью «изменено»; есть кнопки к следующему
  упоминанию (прочитанные уменьшают счётчик) и в конец; себя в @-подсказках нет.
  Picker помнит последний таб, у стикеров/GIF есть недавние и поиск, а наборы
  выбираются иконками-обложками. Для kind='ended' страница рендерит только
  обложку с оверлеем «Трансляция завершилась» (без stage/табов/чата); эффект
  закрывает текущий broadcast-трек audioStore и прячет глобальный плеер. Sticker/GIF-каталог (webm, отдельный is_active,
  rename/delete, обложки, emoji поиска), GIF-наборы и реакции настраиваются в
  `/admin/chat` (редизайн: вкладки, сайдбар наборов, карточки; drag&drop
  файлов на панель или модальный выбор R2FilePicker с загрузкой); R2FilePicker
  и MediaLibraryBrowser показывают превью видео/GIF, TGS-стикеров в сетке, списке и
  полном preview. Файлы в R2.
- **Telegram-импорт стикеров:** форма в админке (`TelegramStickerImportDialog`) делает
  `previewTelegramStickerPack` → `getStickerSet` (без записи в БД), затем
  `importTelegramStickerPack` создаёт/обновляет pack и запускает worker
  (`broadcast-sticker-imports.ts`) под DB-lease (`import_lease_owner`/
  `import_lease_expires_at`, heartbeat 30с; unique lease не даёт двум инстансам
  импортировать один pack). Worker получает `getFile`, скачивает файл через
  `downloadTelegramFile` (тот же `TELEGRAM_API_BASE_URL`, токен не уходит в браузер и не
  логируется), проверяет magic/лимиты и TGS gzip, кладёт файл в R2 через
  `uploadAndCatalogFile` (`preserveImage` для WebP) и пишет `broadcast_stickers`.
  `importDone/importTotal` обновляются в БД, UI поллит load; после рестарта
  `importing` с просроченным lease автоматически продолжает cron/worker (кнопка
  «Продолжить» остаётся ручным путём). Sync не удаляет стикеры: отсутствующие получают
  `source_removed_at`, старые сообщения используют `loadBroadcastStickerMap` без
  фильтра видимости, а новый стикер в наборе появляется только после загрузки в R2.
  R2 orphan/usage учитывают `broadcast_stickers` и `broadcast_gifs`, иначе импортные
  файлы в `broadcasts/` удалялись бы как сироты.
- **Replay read-only и граница chat-модуля:** в `published` чат неизменяем для всех
  ролей. Host-действия `chat/slowMode/pin/purgeUser/mute/unmute`, `POST/PATCH/DELETE`
  сообщений проходят через `assertBroadcastChatWritable` (`server/chat/policy.ts` →
  `server/broadcast-chat-policy.ts`) и получают 409; UI получает `canModerateChat` из
  `broadcastChatCapabilities` (`chat/permissions.ts` → `broadcasts/chat-capabilities.ts`),
  скрывает pin/unpin, mute/unmute, delete/purge, «Выбрать» и selection bar, а при
  переходе в `published` сбрасывает открытые меню/выделение. Pinned-сообщение и
  фильтрация удалённых остаются read-only. Live-модерация по-прежнему идёт по
  `canManageBroadcast`; `POST /messages` в replay теперь тоже запрещён. Общие
  типы/правила/права лежат в `lib/chat`, базовый pinned banner — в `components/chat`;
  generic-код не импортирует `broadcasts`. Пока намеренно сохранены broadcast-таблицы,
  URL `/api/broadcasts/...`, JSON shape, broadcast store/controller и каталог ассетов.
  Для будущего чата сайта нужны отдельный generic server service/repository и
  транспорт (комнаты, сообщения и метаданные по `roomId`), общий client store/UI
  composer/row, политика доступа сайта и отдельная миграция/backfill с `broadcast_*`
  на `chat_*`; это следующая задача, не текущая волна.
- Иллюстрации и моменты: `chapter_moments` (с `version_id` и `timestampSeconds`);
  `broadcast_illustrations` и `chapter_illustrations` — legacy.
- Донат-панель трансляции использует `SupportBlock compact`: Boosty и банковские
  карты показываются только при включённых общих и broadcast-свичерах; Telegram
  Wallet и крипто-кошельки — как раньше.
- Presence: heartbeat 10 с, активное окно 30 с; views уникальны по
  broadcast/user/kind; удаление ловится status-поллингом 5 с.
- Offline: legacy-чат одной главы — Dexie `broadcastChats`; полная запись — снимок
  `broadcastReplays` (items/segments/чат/revision), строка `downloads`
  `kind: 'broadcast-replay'` и OPFS-файлы уникальных аудио. Удаление снимает строку,
  снимок и только неиспользуемые другими загрузками OPFS-файлы; `stale` ставится
  по подтверждённой сервером revision и не удаляет данные автоматически.

## 11. Сайт и медиа

- `/about`, `/community`, `/support` читают `site_pages`; при отсутствии —
  дефолты `site-content.ts`; данные (developers, links, support, benefits)
  нормализуются/санитизируются.
  У `/about` порядок блоков «Переводчики», «Разработчики», «Благодарности»
  хранится в `about.data.sectionOrder`; порядок карточек — в массивах
  developers/credits и в `translators.sort_order` (drag&drop в admin/site).
- `translators` — отдельная таблица, привязка к user, соцсети jsonb, enabled, sort_order.
- `site_settings.media`: `mediaProxyEnabled`, `mediaDirectBaseUrl`;
  при выключенном proxy `/api/media` отдаёт 302 на direct URL.
- `site_settings.mirrors`: список CDN с ролями default/ru/none; root layout
  отдаёт его клиенту, `mirror.ts` применяет; auto выбирает RU на RU-домене.
- `/feedback` 302 на `about.data.feedbackUrl` (http/https/tg).
- Поддержка: карты и криптокошельки имеют три настраиваемых цвета; пустые
  подписи карты не заменяются fallback-текстом; блок TON-кошелька скрыт, если
  нет ни Telegram-кошелька, ни включённого криптокошелька.
- Криптодонаты: привязанные `user_crypto_wallets` сканируются на TON-переводы;
  `donation_ledger` получает source `ton`, memo/idempotency защищает от дублей;
  донаты видны в истории Premium. Walt открывается через
  `https://t.me/walt/start?startapp=send` без адреса.
- Media proxy: safe key (без traversal/control), MIME, Range/416, кэш
  10 МиБ/файл и 100 МиБ total. Новые загрузки всегда получают канонический
  `/api/media/...`; режим проксирования решает, отдать файл сайтом или 302 на
  direct-base. В direct-режиме route делает HEAD к CDN; если объекта там нет,
  отдаёт 302 на signed R2 URL (6 ч, no-store), чтобы не было 404.
- Доступ к `/api/media/<key>`: публично отдаются только ключи, на которые
  ссылается опубликованный контент (обложки книг/опубликованных томов,
  аудио опубликованных глав/версий и видимых эфиров, иллюстрации, аватары,
  site_pages/settings, enabled-переводчики, публичные ассеты чата). Снимок
  ссылок кэшируется на 15 с (`storage/media-access.ts`); черновики,
  неопубликованные тома/главы, скрытые записи, заявки моментов и
  неиспользуемая медиатека отдают 404. Для предпросмотра в админке
  (несохранённые загрузки) ключ доступен admin/author по сессии; остальным — 404.

## 12. UI, роутинг, темы, PWA, SEO

- SSR: `/`, `/books`, книга, том, about/community/support, profile,
  subscription, broadcasts, admin.
- Клиентские: bookmarks/history/downloads/settings/auth (+ login CTA).
  history/downloads/settings доступны гостям; profile/notifications/broadcasts?create=1 — protected.
- `+error.svelte`; 404 для unknown book/volume; admin legacy 303.
- Tailwind v4 + токены; mode-watcher; View Transitions.
- Иллюстрации тома: группы по главам, скрыты до таймкода или клика;
  переключатель «Показать все» действует в текущей сессии.
- Гайд: `features/guide` — `GuideTour` в `+layout.svelte`, состояние в rune-сторе, шаги берутся из `site_settings.guide` (`loadGuideSettings`, порядок/тексты/enabled/audioUrl); прогресс — `user.guide_completed_at` через `POST /api/guide/complete` при достижении последнего шага; после входа `guideSessionId` + localStorage флаг сессии запускает гайд только один раз, завершённый гайд не автостартует на новых устройствах; отдельные шаги открывают поиск с запросом, плеер, Boosty-модалку, Telegram QR-модалку, переключают вкладки тома; админ-редактор — `SiteGuideTab` (карточки, drag&drop, BaseModal/drawer). Гайд обходит все пункты главного меню: перед переходом открывает меню (mobile sheet / свёрнутый desktop sidebar, «Другое»), подсвечивает пункт, показывает tap-cue и после клика-нажатия переходит на страницу; `GuideStep.press` различает navigate/toggle/blocked (внешняя обратная связь), `adminOnly` фильтруется в `buildGuideSteps` по `page.data.isAdmin`. При изменении канонического порядка старая версия настроек мигрирует в `GUIDE_SETTINGS_VERSION=2`; настройка порядка/текстов/аудио остаётся в админке.
- Глобальный поиск: `GET /api/search?q=` (2–100 символов, 120/мин, ≤5 на группу,
  `private, no-store`) отдаёт группы книг, томов, глав, иллюстраций, страниц, меню и
  настроек; тома/главы — только `published`; иллюстрации — только `canReveal` по
  серверному прогрессу (`isIllustrationTimingLocked`); профиль/уведомления — только
  с сессией, админка — только admin. UI — `widgets/global-search` (кнопка в
  сайдбаре и мобильной шапке, ⌘K/Ctrl+K, debounce + AbortController, группы,
  стрелки/Enter/Esc, подсветка без `{@html}`).
- Статистика тома/глав: до одного знака после запятой через
  `formatStatNumber` (`ru-RU`).
- PWA: manifest #09090b, ручная версионированная регистрация SW (`injectRegister: null`),
  offline-manifest, public/auth page caches (без редиректов), image/audio/video cache,
  офлайн fallback со ссылкой в настройки, safe-area; одноразовая очистка остатков
  прежнего Nuxt-приложения (`legacy-cleanup.ts`).
- Главная: позиции мобильного кадра изображения/видео задаются отдельно для
  portrait/landscape; админка показывает drag-рамку и кнопку
  «Подогнать видео под изображение».
- OG/SEO: OpenGraphMeta на книге/томе; у трансляции — ручные meta; sitemap
  только книги/тома; динамический `/robots.txt` + `X-Robots-Tag` на non-prod
  через `DISALLOW_INDEXING=true`; `lang=ru`.

## 13. Ошибки, логирование, наблюдаемость

- `handleError` + `recordAppError` (`app_error_logs`, `POST /api/client-errors`,
  `hooks.client.ts`, `/admin/errors`) + `createLogger` (`LOG_FORMAT=json`).
- `/api/metrics` — Prometheus; `/health` — БД; Docker healthcheck.
- `/admin/analytics` — продуктовая панель прослушиваний и донатов.

## 14. Сборка, конфигурация, деплой

- SvelteKit-конфиг в `vite.config.ts`; `pnpm build` → `build/`;
  production — `node server.js` (gzip, cache, graceful).
- Dev Vite 5173; preview 4173; Traefik dev 5173/5174; production app 3000.
- Docker/PaaS: `deploy/paas/compose.yaml` (dev/test/prod + `files-proxy` для RU),
  `deploy/legacy/compose.yaml` (сосуществование старого Nuxt+Go сайта с `noindex`),
  multi-stage, non-root, миграции в entrypoint, healthcheck, Traefik/PaaS SSL,
  edge rate limit analytics, BODY_SIZE_LIMIT 550M.
- Деплой: один reusable `.github/workflows/deploy.yml` (workflow_call) для
  dev/test/prod; caller-файлы задают только триггер, concurrency и входы.
  Сторонние actions закреплены по commit SHA, образы в compose/Dockerfile.test —
  по digest (`image:tag@sha256:...`). В Dockerfile.test нет
  `dangerously-allow-all-builds`: скрипты сборки зависимостей задаёт `allowBuilds`
  в `pnpm-workspace.yaml`.
- Миграции `0000–0084` (85 файлов); `0005` no-op; `db:push` — dev-shortcut.
- Тесты: 722 unit-тестов, 10 e2e-файлов / 60 прогонов.

## 15. Ограничения и компромиссы

1. In-memory rate limit'ы и broadcast-кэши на процесс; multi-replica не делит.
   Durable-очереди (Telegram, Drive, импорт стикеров) и presence — в PostgreSQL, см. §5.8/§9.
2. CSP: script nonce (без `unsafe-inline`), style `unsafe-inline`; в `script-src`/`connect-src` только явный allowlist (`csp-policy.ts`: Umami, Telegram, Yandex RTB, TonConnect-бриджи, зеркала), без `https:`; runtime-хосты Umami/медиа добавляет `hooks.server.ts`. HSTS и `X-Robots-Tag`; CSRF — Origin/Sec-Fetch-Site в hooks, токенов нет.
3. `syncBookDetails` гидрирует через `Promise.all` — не атомарно.
4. `buildDailyStatId` — 34 символа для default, 42 для именованной версии.
5. `admin/users` (по 25) и `admin/content` (>100, по 50) пагинируются; поиск limit 20/30.
6. `broadcast_illustrations` и `chapter_illustrations` — legacy, данные перенесены в `chapter_moments`.
7. `chapters.published` default false; забытая публикация скрывает главу.
   `volumes.published` default true в схеме, новый том из формы — `false`;
   неопубликованный том скрыт из публичных API/SSR/каталога/sitemap/манифеста.
8. OPFS и CacheStorage привязаны браузером к origin (отдельно для Main и RU);
   имена версий в OPFS кодируются, старый default сохранён.
9. Закладка сохраняет клиентский UUID и перегенерируется сервером только при
   конфликте с чужим `user_id` (`bookmarkIdMap`).
10. analytics/listen пишет в транзакции; логические сессии дедуплицируются unique-ключом, дневной кредит и анонимная квота атомарны.
11. `progress/clear` и `history/clear` — 10/мин, `delete` — 3/час с проверкой Origin.
12. R2-удаление только admin content/broadcasts.
13. Нет UI repeat/shuffle/queue и мобильной громкости; `mediaSession.setPositionState` обновляется при воспроизведении.
14. Broadcast chat/reactions только при активной подписке; live/replay.
15. Subscription — не гейт книг; только broadcasts/community.

## 16. Рецепты изменений

См. [AGENTS.md](../AGENTS.md) §7.
