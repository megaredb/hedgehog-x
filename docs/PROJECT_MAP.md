# PROJECT_MAP.md — карта репозитория

Документ перечисляет **фактические** файлы, маршруты, контракты, таблицы и модули.
Составлен по коду; числа сняты командами на текущем HEAD.

## 1. Масштаб

| Метрика                      |                      Значение | Проверка                                                         |
| ---------------------------- | ----------------------------: | ---------------------------------------------------------------- |
| Файлов в `src/`              |                           580 | `find src -type f`                                               |
| `.svelte`                    |                           273 | `find src -name '*.svelte'`                                      |
| `.ts`                        |                           304 | `find src -name '*.ts'`                                          |
| Строк `src/**/*.{ts,svelte}` |                        76 960 | `find src ... \| wc -l`                                          |
| Страниц (`+page.svelte`)     |                            31 | `find src/routes -name '+page.svelte'`                           |
| Файлов `+server.ts`          |                            42 | `find src/routes -name '+server.ts'`                             |
| HTTP-обработчиков            |                            38 | GET/POST в нескольких файлах                                     |
| Load-модулей                 |                            29 | `+page.server.ts`, `+layout.server.ts`, `+page.ts`, `+layout.ts` |
| Таблиц БД                    |     58 (54 доменных + 4 auth) | `grep -c 'pgTable('`                                             |
| Миграций                     |              77 (`0000–0076`) | `ls drizzle/*.sql`                                               |
| Dexie stores                 |                      16 (v10) | `src/lib/client/db/index.ts`                                     |
| Действий очереди             |                            11 | `SyncItem.action`                                                |
| Unit-файлов                  |                           104 | `find src -name '*.test.ts'`                                     |
| Unit-тестов                  |                           684 | `node --import tsx --test "src/**/*.test.ts"`                    |
| E2E-файлов                   |                            10 | `ls e2e/*.e2e.ts`                                                |
| E2E-тестов                   |                            60 | `grep -rhoE '\btest\(' e2e/*.e2e.ts`                             |
| UI-каталогов                 |                            28 | `find src/lib/components/ui -maxdepth 1 -type d`                 |
| UI-`.svelte`                 | 160 (28 каталогов, 27 barrel) | `find src/lib/components/ui -name '*.svelte'`                    |
| Скриптов `package.json`      |                            27 | `Object.keys(scripts).length`                                    |
| Переменных в `.env.example`  |                            53 | `grep -cE '^[A-Z][A-Z0-9_]+=' .env.example`                      |
| Файлов в `static/`           |                            27 | `find static -type f`                                            |

## 2. Верхний уровень

| Путь                                                                         | Назначение                                                                                                                                                                                            |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`                                                                       | SvelteKit-приложение                                                                                                                                                                                  |
| `drizzle/`                                                                   | 77 миграций `0000–0076` + `meta/` (`_journal.json`)                                                                                                                                                   |
| `e2e/`                                                                       | Playwright: 10 файлов                                                                                                                                                                                 |
| `scripts/`                                                                   | 11 файлов: migrate, entrypoint, grant-admin, auth-schema, normalize-storage, setup-local-tls, backfill-donation-ledger, backfill-audio-sizes, load-test-broadcast, serveo-webhook, generate-app-icons |
| `dynamic/`                                                                   | Traefik file-provider dev (`*.hedgehog-inc.localhost`)                                                                                                                                                |
| `deploy/paas/`                                                               | Единый Docker Compose для Dokploy / Coolify (`compose.yaml`, `files-proxy`, `.env.{dev,test,prod}.example`)                                                                                           |
| `deploy/legacy/`                                                             | Стек временного сосуществования старого Nuxt+Go сайта с `X-Robots-Tag: noindex, nofollow`                                                                                                             |
| `docker/`                                                                    | `init-umami-db.sh`                                                                                                                                                                                    |
| `assets/appstore-images/`                                                    | Исходные iOS/Android/Windows-иконки; из них пересобираются PWA/Apple/favicon-ассеты                                                                                                                   |
| `static/`                                                                    | Аудио, изображения, видео, QR, PWA-иконки, favicon (27 файлов; `robots.txt` динамический)                                                                                                             |
| `server.js`                                                                  | Production HTTP: gzip, cache-заголовки, graceful shutdown                                                                                                                                             |
| `Dockerfile` / `Dockerfile.test`                                             | Production / Playwright-образ                                                                                                                                                                         |
| `compose.yaml`, `compose.dev.yml`, `compose.prod.yml`, `compose.test.yml`    | Инфраструктура                                                                                                                                                                                        |
| `vite.config.ts`                                                             | Единственный конфиг SvelteKit, Tailwind, PWA (отдельного `svelte.config.js` нет)                                                                                                                      |
| `drizzle.config.ts`                                                          | Drizzle Kit (требует `DATABASE_URL`)                                                                                                                                                                  |
| `playwright.config.ts`                                                       | Preview `4173`, chromium                                                                                                                                                                              |
| `eslint.config.js`, `prettier.config.js`, `tsconfig.json`, `components.json` | Качество кода и shadcn-алиасы                                                                                                                                                                         |
| `pnpm-workspace.yaml`, `.npmrc`, `.nvmrc`                                    | Node 26, pnpm 11.7.0                                                                                                                                                                                  |

## 3. Страницы (30)

| URL                          | Файлы                                                                    | SSR             | Данные                                                                                                       | Возможности                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------ | --------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                          | `+page.svelte`, `+page.server.ts`                                        | да, БД          | `books`                                                                                                      | Витрина, `?book=`, видео-фон opt-in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `/books`                     | `+page.svelte`, `+page.server.ts`                                        | да, БД          | книги + counts                                                                                               | Каталог без поиска; считаются только опубликованные тома и их опубликованные главы                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `/books/[bookId]`            | `+page.svelte`, `+page.server.ts`, `+layout.ts`                          | да, БД + Dexie  | книга/опубликованные тома (все — для admin/author), агрегированная статистика тома                           | Сетка/список с сохранением вида, сортировка томов, OG, фоновый sync; 404; неопубликованные тома — только admin/author; hover-popup тома (главы, лайки = сумма chapter_likes, закладки, иллюстрации, моменты, длительность, статус, описание, год из createdAt; без CTA; fixed, viewport-aware) только для mouse pointer, touch не открывает и scroll закрывает                                                                                                                                                                                                                                                            |
| `/books/[bookId]/[volumeId]` | `+page.svelte`, `+page.server.ts`, `+page.ts`                            | да, БД + Dexie  | книга, тома, опубликованные главы, иллюстрации и тайминги, версии, лайки, серверный прогресс, support        | Табы главы/закладки/иллюстрации/обсуждение, версия, `?chapter=&version=&tab=`, плеер, completion modal; иллюстрации сгруппированы по главам, скрыты до таймкода/клика, есть свитчер «Показать все»; лайки и часы — до 1 знака; неопубликованный том — 404 (кроме admin/author)                                                                                                                                                                                                                                                                                                                                            |
| `/bookmarks`                 | `+page.svelte`                                                           | каркас          | Dexie + broadcast-метаданные                                                                                 | Локальная страница; после logout данные очищаются. Поиск, фильтры, сортировка, пагинация, play, редактор, delete, share/public link                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `/history`                   | `+page.svelte`                                                           | каркас          | Dexie `history` (сессии прослушивания; fallback — `progress`)                                                | Серверный guard → `/auth`; группировка по дням, пагинация, play, полная очистка                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `/notifications`             | `+page.svelte`, `+page.server.ts`                                        | да, БД          | `notifications`, `chapters`/`volumes`/`books`, `user_preferences`                                            | Серверный guard → `/auth`; вкладки «Обновления»/«Важное» со счётчиками, подвкладки «Платежи»/«Системное», select «Новое/Прочитанные», чекбоксы, массовые read/delete, меню «К настройкам» → `/settings?section=notifications`, обложки/иконки типов, пагинация, bell badge                                                                                                                                                                                                                                                                                                                                                |
| `/downloads`                 | `+page.svelte`, `+page.server.ts`                                        | да, БД + каркас | Dexie `downloads`, `chapters`, `volumes`, `broadcastChats`, `broadcastReplays`; replay ids из `broadcasts`   | Доступна гостям (без guard); очередь, сохранённые тома, офлайн-записи эфиров, удаление с предупреждением о чатах                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `/settings`                  | `+page.svelte`, `+page.server.ts`, `settings-helpers.ts`                 | да, БД + каркас | `user_preferences` (8 sync категорий), `push_subscriptions` (+`quiet`), `site_settings`, localStorage, Dexie | Доступна гостю; Remanga-подобный сайдбар (профиль + аудио/сеть/хранилище/sync/уведомления), активный `?section=`, старый `#sync`; `NotificationSettings`: push-подписка через PushManager, permission, per-device тихая доставка; категории (все кроме Push) — в общем `UPDATE_PREFERENCES` sync; seek step, rate, зеркала, кэш/OPFS, sync                                                                                                                                                                                                                                                                                |
| `/profile`                   | `+page.svelte`, `+page.server.ts`                                        | да, БД + каркас | subscription, session, accounts                                                                              | Карточка подписки, link/unlink, удаление                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `/subscription`              | `+page.svelte`, `+page.server.ts`                                        | да, БД          | subscriptions, sources, events, price notices/settings, donations                                            | Гость видит CTA, цену дня и витрину преимуществ; статус, дата окончания, баланс/нехватка до дня, преимущества, Boosty, донаты, история, цена, уведомления, `?/check`, `?/dismissNotice`                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `/auth`                      | `+page.svelte`                                                           | каркас          | better-auth                                                                                                  | Telegram/Discord, ошибки, safe `from`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `/community`                 | `+page.svelte`, `+page.server.ts`                                        | да, БД          | `site_pages.data`                                                                                            | Соцсети и преимущества из админки                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `/support`                   | `+page.svelte`, `+page.server.ts`                                        | да, БД          | `site_pages.data`                                                                                            | Boosty, карты (3 цвета, пустые подписи), крипто-кошельки (3 цвета), Telegram Wallet, Walt; блок «Кошелёк» скрыт без Telegram/крипто-способов; QR                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `/donors`                    | `+page.svelte`, `+page.server.ts`                                        | да, БД          | `donation_ledger`, `user`, `site_settings.features`                                                          | Топ донаторов (всё время / 30 дней), приватность сумм, лимит мест или режим «без ограничения»                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `/about`                     | `+page.svelte`, `+page.server.ts`                                        | да, БД          | `site_pages.data`, `translators`                                                                             | Автор, разработчики, переводчики, аватары                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/broadcasts`                | `+page.svelte`, `+page.server.ts`                                        | да, БД          | live/published, host fields                                                                                  | Список эфиров/записей, вкладки «Все/Официальные/Сообщество/Мои» + `?scope=`; поиск и кнопка создания в одной строке; отдельного my-списка нет, действия владельца — у карточек в «Моих»; создание/управление только с активной подпиской                                                                                                                                                                                                                                                                                                                                                                                  |
| `/broadcasts/new`            | `+page.svelte`, `+page.server.ts`                                        | да, БД          | books, published volumes/chapters, broadcast_items, host fields, media_assets/R2                             | Создание/редактирование; программа из глав (hidden `items`, модалка теперь стартует с отмеченными текущими главами и применяет изменение набора; лимит 100, поиск, версия озвучки); обложки и суммарное время томов в модалке и программе; обложка — любое изображение R2; drag&drop/reorder; `broadcast_items` в транзакции, `chapterId/versionId` первой главы                                                                                                                                                                                                                                                          |
| `/broadcasts/[id]`           | `+page.svelte`, `+page.server.ts`                                        | да, БД + client | broadcast, messages, images, listeners, progress, host bookmarks, hostLibrary (LIVE)                         | Live/scheduled/replay; ведущий управляет плеером, слушатель — только локально; в LIVE ведущий добавляет/убирает не прозвучавшие главы и видит статусы/«Прослушано N из M»; в программе обложки и суммарное время томов; вкладки «Чат/Инфо/Закладки» (`?tab=`/`?ltab=`), end в шапке чата/«Инфо»; чат, реакции (быстрый ряд + раскрываемый пикер), multi-select, стикеры/GIF, edit в composer, jump-кнопки, иллюстрации, OG; маркеры моментов/иллюстраций/закладок на program bar и tooltip; кнопки «Моменты эфира» и «Предложить таймкод»; иллюстрации показывают главу и подпись                                         |
| `/admin`                     | `+layout.server.ts`, `+layout.svelte`, `+page.server.ts`, `+page.svelte` | да, БД          | counts, recent, active subscribers                                                                           | Dev self-promote                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `/admin/analytics`           | `+page.server.ts`, `+page.svelte`                                        | да, БД          | listening + revenue                                                                                          | 30 дней, top-5, сессии, донаты, Umami                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `/admin/content`             | `+page.server.ts`, `+page.svelte`                                        | да, БД          | книги, тома, главы, версии, иллюстрации, `chapter_moments`, broadcasts.coverUrl                              | Управление контентом, published (главы и свичер тома), masonry R2 picker, media lightbox, визуальная рамка фона, nullable volume number, badge/sort, query-состояние, SQL-пагинация по 50 (>100); «Галерея тома» + «Таймлайн главы» (встроенный аудиоплеер, пины по playhead); сложные/модальные формы — явная кнопка «Сохранить» + `Ctrl/Cmd+S` (`dirtyForm`)                                                                                                                                                                                                                                                            |
| `/admin/media`               | `+page.server.ts`, `+page.svelte`                                        | да, БД          | `media_assets`, `app_error_logs`, R2/локальное хранилище                                                     | Медиатека: коллаж (masonry) и список, блок «Недоступные файлы у пользователей» (`source=media`), поиск/фильтры, SHA-256 дедупликация, синхронизация R2 ↔ БД, редактирование метаданных/тегов, просмотр использований, очистка осиротевших файлов (`user_uploads` или `all`)                                                                                                                                                                                                                                                                                                                                               |
| `/admin/moments`             | `+page.server.ts`, `+page.svelte`                                        | да, БД          | `moment_submissions`, `chapter_moments`, `user`                                                              | Очередь модерации предложенных пользователями таймкодов и иллюстраций (`pending`/`approved`/`rejected`) с аудио-предпрослушкой и 1-click белым/чёрным списком                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `/admin/broadcasts`          | `+page.server.ts`, `+page.svelte`                                        | да, БД          | broadcasts, chapters, viewers, site_settings                                                                 | Список, редактирование, старт/конец/публикация, удаление, статистика; фильтр `?filter=`; флаги `broadcastViewAll/broadcastCreateAll/broadcastCoverUploads`; создание — на отдельной странице                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `/admin/broadcasts/new`      | `+page.server.ts`, `+page.svelte`                                        | да, БД          | broadcasts, broadcast_items, books/volumes/chapters                                                          | Отдельная страница создания официального эфира: мультивыбор глав (предвыбор через редактор программы), обложки/суммарное время томов, дата, обложка через ImageField, флаги записи/публикации/чата; `createBroadcast` транзакционно пишет программу                                                                                                                                                                                                                                                                                                                                                                       |
| `/admin/broadcasts/assets`   | `+page.server.ts`, `+page.svelte`                                        | да, БД + R2     | broadcast_reaction_emojis, broadcast_sticker_packs/stickers, broadcast_gif_packs/gifs                        | Новый UI: вкладки Реакции/Стикеры/GIF, сайдбар наборов, карточки; реакции добавить/удалить; стикеры: наборы, загрузка webp/tgs/webm, переименование/удаление/скрытие набора, удаление/скрытие отдельного стикера, иконка из стикера; GIF: наборы, загрузка mp4/webm, переименование/удаление/скрытие, иконка из GIF, удаление GIF. Добавление — drag&drop на панель или R2FilePicker (выбор/загрузка). Ссылка из шапки `/admin/broadcasts`                                                                                                                                                                                |
| `/admin/notifications`       | `+page.server.ts`, `+page.svelte`                                        | да, БД          | `notifications`, `chapters`/`books`/`volumes`, `user`, `subscriptions`/sources                               | Статистика по типам; ручная отправка важного (`payment`/`system`) с аудиторией «все / Premium / вечный Premium / без Premium / только мне / конкретный пользователь»; `use:enhance` без перезагрузки страницы (форма сохраняет получателя/поля); примеры всех типов (`sendExample`) с выбором получателей и повторной отправкой (новый `dedupeKey` на клик); вкладки Рассылка/Примеры/Кнопки Telegram/Последние рассылки; вкладка кнопок настраивает 4 подписи и 4 независимых переключателя (`site_settings`); последние рассылки — серверные пагинация 15, поиск q, фильтр kind, сортировка, прогресс прочёта, удаление |
| `/admin/site`                | `+page.server.ts`, `+page.svelte`                                        | да, БД          | site_pages, translators, site_settings, user                                                                 | Тексты страниц, поддержка, соцсети, переводчики, медиа-прокси, зеркала, feedback URL, «Реклама», позиции фона главной, лимиты загрузки image/audio/video/document; автосохранение и toast                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/admin/subscriptions`       | `+page.server.ts`, `+page.svelte`                                        | да, БД          | subscriptions, subscription_settings                                                                         | Цена дня, автоподписка новым пользователям; выдача конкретному пользователю — в `/admin/users`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `/admin/users`               | `+page.server.ts`, `+page.svelte`                                        | да, БД          | user, account, subscriptions, events, donations                                                              | Роли (бейдж в карточке), подписки, донаты, аудит; фильтры, SQL-пагинация по 25 и выбор пользователя в query ; пункт «…» → «Отправить уведомление» ведёт на `/admin/notifications?user=<id>`                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `/admin/users/integrations`  | `+page.server.ts`, `+page.svelte`                                        | да, БД          | Telegram/Discord API                                                                                         | Статус, webhook, роли                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `/admin/errors`              | `+page.server.ts`, `+page.svelte`                                        | да, БД          | `app_error_logs`, `user`                                                                                     | Журнал серверных, клиентских и медиа-ошибок (`server`/`client`/`media`): дедуп-отпечатки, счётчик повторов, фильтры (открытые/решённые, источник), разбор/очистка                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `/admin/[legacy]`            | `+page.server.ts`, `+page.svelte`                                        | 303             | —                                                                                                            | Редирект на `/admin/content`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

Особые маршруты:

- `/feedback` — `+server.ts`, 302 на `safeFeedbackTarget(about.data.feedbackUrl)` (http/https/tg).
- `/health` — `select 1`.
- `/robots.txt` — динамическая выдача (`Disallow: /` при `DISALLOW_INDEXING=true`, стандартные правила в `prod`).
- `/sitemap.xml` — книги/опубликованные тома.
- `/api/auth/*` — без файлов, через `svelteKitHandler`.

### 3.1. Защита маршрутов

- Серверный guard в `hooks.server.ts` для `/history`, `/admin`,
  `/broadcasts/new`; гость получает `303 /auth?from=...`.
  `/subscription` доступна гостю как CTA-страница.
- `/profile` защищён клиентским guard после разрешения сессии; при logout
  выполняется переход с защищённой страницы, auth-кэш очищается.
- `/profile/moments` — отдельная серверная страница «Мои предложения» только
  для своих `moment_submissions`: поиск, статус/действие, сортировка,
  диапазон дат (Москва), пагинация, превью иллюстрации; в `/profile` только
  кнопка перехода и счётчик.
- `/bookmarks` — локальная страница без серверных приватных данных; при logout
  Dexie очищается.
- Service worker пробрасывает серверный auth redirect, а не отдаёт offline-shell.

### 3.2. Load-модули (28)

`+layout.server.ts`, `+page.server.ts`; `about`, `books`, `books/[bookId]`,
`books/[bookId]/[volumeId]`, `broadcasts`, `broadcasts/new`,
`broadcasts/[id]`, `community`, `donors`, `downloads`, `profile`, `subscription`,
`support`; `admin` layout/page, `admin/analytics`, `admin/broadcasts`,
`admin/content`, `admin/errors`, `admin/site`, `admin/users`, `admin/users/integrations`,
`admin/subscriptions`, `admin/[legacy]`; `books/[bookId]/+layout.ts`, `books/[bookId]/[volumeId]/+page.ts`.

## 4. API (42 файла `+server.ts`)

### 4.1. Контент, пользователь, служебное

| Метод и путь                           | Auth             | Ограничения                                                                                                                                                                                                                                                                                             | Ответ                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/books`                       | нет              | —                                                                                                                                                                                                                                                                                                       | Все книги, `created_at DESC`, без кэша                                                                                                                                                                                                                                                                                                                                    |
| `GET /api/books/[bookId]`              | нет              | —                                                                                                                                                                                                                                                                                                       | Дерево книги; только `volumes.published=true` и `chapters.published=true`; ETag SHA1; 304/404; `public, max-age=0, must-revalidate`                                                                                                                                                                                                                                       |
| `GET /api/user/sync`                   | обязательна      | —                                                                                                                                                                                                                                                                                                       | Личные лайки/прогресс/закладки (с маппингом чужих ID)/история/preferences (≤500 записей; 8 account-wide notification полей); `isNewUser`; `no-store`                                                                                                                                                                                                                      |
| `GET /api/notifications`               | обязательна      | `page`, `limit` 1–50, `filter=unread\|read\|all`, `category=updates\|broadcasts\|proposals\|important`, `kind=payment\|system`                                                                                                                                                                          | `items` (+ обложки/типы), `total`, `allTotal`, `updatesTotal`, `importantTotal`, `paymentTotal`, `systemTotal`, `proposalsTotal`, `broadcastsTotal`, `updatesUnread`, `importantUnread`, `paymentUnread`, `systemUnread`, `proposalsUnread`, `broadcastsUnread`, `page`, `pageSize`, `hasMore`, `filter`, `category`, `importantKind`, `unreadCount`; `private, no-store` |
| `GET /api/notifications/unread-count`  | обязательна      | —                                                                                                                                                                                                                                                                                                       | `{unreadCount}`; `private, no-store`                                                                                                                                                                                                                                                                                                                                      |
| `POST /api/notifications/read`         | обязательна      | JSON; `ids` ≤100 или без `ids` — все                                                                                                                                                                                                                                                                    | `{ok:true, unreadCount}`; 400                                                                                                                                                                                                                                                                                                                                             |
| `POST /api/notifications/delete`       | обязательна      | JSON `{ids: string[]}` 1–500, только свои                                                                                                                                                                                                                                                               | `{ok:true, unreadCount}`; 400/401                                                                                                                                                                                                                                                                                                                                         |
| `GET/POST /api/notifications/settings` | обязательна      | JSON: `enabled` (legacy) или account-wide поля `chapterNotifications`, `paymentNotifications`, `systemNotifications`, `proposalNotifications`, `broadcastOfficialNotifications`, `broadcastCommunityNotifications`, `telegramNotifications`, `telegramQuiet`; Push и push-quiet — per-device (не здесь) | Текущие/обновлённые предпочтения уведомлений; `private, no-store`                                                                                                                                                                                                                                                                                                         |
| `POST /api/push/subscribe`             | обязательна      | JSON `{subscription: {endpoint, keys:{p256dh,auth}}, deviceKey?: 16–128 chars, quiet?: boolean}`                                                                                                                                                                                                        | Upsert endpoint + deviceKey + per-device `quiet`; удаляет старые подписки этого устройства/legacy-UA; `{ok:true, deviceCount, quiet}`; 400/401                                                                                                                                                                                                                            |
| `POST /api/push/unsubscribe`           | обязательна      | JSON `{endpoint}`                                                                                                                                                                                                                                                                                       | Удаление своей подписки; 400/401                                                                                                                                                                                                                                                                                                                                          |
| `POST /api/user/sync`                  | обязательна      | body ≤1 МиБ; массивы ≤100; 120/мин; транзакция                                                                                                                                                                                                                                                          | counts, `bookmarkIdMap`, `skipped/rejected/errors`; 400/413/429/500                                                                                                                                                                                                                                                                                                       |
| `POST /api/user/delete`                | обязательна      | `Origin`/`Sec-Fetch-Site`; 3/час                                                                                                                                                                                                                                                                        | Удаляет user, сессии, обнуляет ссылки админа; аналитика и донаты обезличиваются; cookie чистятся                                                                                                                                                                                                                                                                          |
| `GET /api/user/delete`                 | —                | —                                                                                                                                                                                                                                                                                                       | 405                                                                                                                                                                                                                                                                                                                                                                       |
| `POST /api/user/progress/clear`        | обязательна      | 10/мин                                                                                                                                                                                                                                                                                                  | Удаляет `listening_progress`; `private, no-store`                                                                                                                                                                                                                                                                                                                         |
| `POST /api/user/privacy`               | обязательна      | —                                                                                                                                                                                                                                                                                                       | Обновляет `user.show_in_donors_list` / `show_donation_amount`; `private, no-store`                                                                                                                                                                                                                                                                                        |
| `POST /api/user/history/clear`         | обязательна      | 10/мин                                                                                                                                                                                                                                                                                                  | Удаляет `listening_history`; `private, no-store`                                                                                                                                                                                                                                                                                                                          |
| `POST /api/analytics/listen`           | гость допустим   | batch ≤100; 60/мин; 1..300 с; окно `startedAt`                                                                                                                                                                                                                                                          | Частичный приём, `accepted/rejected`                                                                                                                                                                                                                                                                                                                                      |
| `POST /api/presence`                   | гость/авториз.   | `isTrustedRequest`; тело ≤4096; 60/мин identity + 300/мин IP                                                                                                                                                                                                                                            | Heartbeat онлайна/что слушает; cookie `hedgehog_presence_id`; 200/400/403/413/429                                                                                                                                                                                                                                                                                         |
| `GET /api/presence`                    | admin/author     | 120/мин                                                                                                                                                                                                                                                                                                 | summary `{total,registered,listening}`, зарегистрированные online-пользователи + трек; `private, no-store`                                                                                                                                                                                                                                                                |
| `POST /api/client-errors`              | гость допустим   | `isTrustedRequest`; 20/мин; 32 КиБ тело, 4 КиБ стек                                                                                                                                                                                                                                                     | Дедуп-логирование клиентских JS/Promise/медиа (`source=client                                                                                                                                                                                                                                                                                                             | media`) ошибок в `app_error_logs`; 200/400/429 |
| `GET /api/offline/manifest`            | нет              | —                                                                                                                                                                                                                                                                                                       | Страницы, книги/опубликованные тома/главы-метаданные, изображения, видео, аудио завершения; `private, no-store`; админка исключена                                                                                                                                                                                                                                        |
| `GET /api/volumes/[volumeId]/stats`    | нет              | —                                                                                                                                                                                                                                                                                                       | Общие лайки глав и прослушанные секунды тома; `chapterLikes` для списка; `public, max-age=5`; 404 для неопубликованного тома (кроме admin/author)                                                                                                                                                                                                                         |
| `GET/POST /api/user/wallets`           | да               | —                                                                                                                                                                                                                                                                                                       | Привязка TON-кошельков только после ton_proof; raw-адрес уникален; скан донатов только по verified_at                                                                                                                                                                                                                                                                     |
| `GET /api/user/wallets/proof`          | да               | —                                                                                                                                                                                                                                                                                                       | Одноразовый nonce в HttpOnly-cookie для ton_proof                                                                                                                                                                                                                                                                                                                         |
| `GET /api/media/[...key]`              | нет              | safe-key (без traversal/control), MIME; Range; 10 МиБ/файл, 100 МиБ кэш; `?w=320\|480\|640\|960\|1440\|1920&f=avif\|webp` для всех R2-изображений                                                                                                                                                       | 200/206/302/416; direct/signed R2 fallback; `?proxy=1` — принудительный прокси; ресайз-варианты кэшируются на диске                                                                                                                                                                                                                                                       |
| `GET /api/metrics`                     | admin или Bearer | `timingSafeEqual`                                                                                                                                                                                                                                                                                       | Prometheus                                                                                                                                                                                                                                                                                                                                                                |
| `GET /health`                          | нет              | `select 1`                                                                                                                                                                                                                                                                                              | 200/503                                                                                                                                                                                                                                                                                                                                                                   |
| `GET /sitemap.xml`                     | нет              | —                                                                                                                                                                                                                                                                                                       | XML, 1 час                                                                                                                                                                                                                                                                                                                                                                |
| `GET /feedback`                        | нет              | —                                                                                                                                                                                                                                                                                                       | 302                                                                                                                                                                                                                                                                                                                                                                       |

### 4.2. Трансляции

| Метод и путь                                       | Auth          | Ограничения                                                                                                                          | Ответ                                                                                                      |
| -------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `GET /api/broadcasts/active`                       | нет           | —                                                                                                                                    | Текущая/ближайшая трансляция, listeners, serverNow                                                         |
| `GET /api/broadcasts/[id]/state`                   | user + доступ | —                                                                                                                                    | Состояние, сообщения, изображения, моменты, hostBookmarksByItem, listeners, participants                   |
| `GET /api/broadcasts/[id]/bookmarks`               | user + доступ | —                                                                                                                                    | Закладки ведущего для полосы прогресса                                                                     |
| `GET /api/broadcasts/[id]/status`                  | нет           | —                                                                                                                                    | `{exists:true}`/404; для очистки плеера                                                                    |
| `GET/POST /api/broadcasts/[id]/progress`           | user + доступ | позиция clamp                                                                                                                        | Replay/live прогресс                                                                                       |
| `POST /api/broadcasts/[id]/heartbeat`              | user + доступ | только live                                                                                                                          | Presence, listeners                                                                                        |
| `POST /api/broadcasts/[id]/leave`                  | user          | —                                                                                                                                    | Отметка выхода                                                                                             |
| `POST /api/broadcasts/[id]/view`                   | user + доступ | live/replay                                                                                                                          | Просмотр                                                                                                   |
| `POST /api/broadcasts/[id]/messages`               | user + доступ | 500 симв.; 5/10 с; allowlist ссылок; reply/tag; stickerId/gifId                                                                      | Сообщение                                                                                                  |
| `GET /api/broadcasts/[id]/messages`                | user + доступ | page 30, `before`                                                                                                                    | История                                                                                                    |
| `POST /api/broadcasts/[id]/reactions`              | user + доступ | эмодзи из `broadcast_reaction_emojis`; только live; не своё                                                                          | Toggle + counts                                                                                            |
| `POST /api/broadcasts/[id]/host`                   | host/admin    | start/end/seek/switchItem/addItems/removeItem/autoStart/setPlaybackRate/illustration/chat/slow_mode/pin/unpin/mute/unmute/purge_user | Модерация и управление эфиром; addItems/removeItem только для LIVE community-эфира и только непрослушанных |
| `DELETE /api/broadcasts/[id]/messages/[messageId]` | host/admin    | soft-delete (`deleted_at`, `deleted_by`)                                                                                             | Удаление сообщения                                                                                         |

Доступ: `isAdminRole(role)` (admin/author) или активная подписка. Чат —
live/replay с `chatEnabled`, а для scheduled открывается за 1 час до старта.
Модерация чата (`pin`/`mute`/`unmute`/`purge_user`, `DELETE messages/[messageId]`)
доступна ведущему собственной трансляции и без активной подписки; остальные
действия ведущего (`start/end/seek/illustration/chat/slow_mode`) требуют
`canManageCommunityBroadcast`.

### 4.3. Админ/интеграции

| Метод и путь                              | Auth                                 | Назначение                                                                                                    |
| ----------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `GET /api/admin/integrations`             | `requireFullAdmin`                   | Статус Telegram/Discord, кэш 10 с                                                                             |
| `POST/GET /api/admin/broadcast-assets`    | `requireAdmin`                       | Эмодзи реакций, наборы стикеров (webp/tgs/webm), GIF-наборы (mp4/webm); скрытие отдельных стикеров/GIF; R2    |
| `GET /api/admin/r2/files`                 | `requireAdmin`                       | Каталог `media_assets`: `type`, `folder`, `q`, `unusedOnly`, `page`, `limit`, `maxBytes`                      |
| `POST /api/admin/r2/files`                | `requireAdmin`                       | Загрузка в смысловые папки с SHA-256 дедупликацией; лимиты из `site_settings.uploads`                         |
| `POST /PUT /api/admin/r2/files/multipart` | `requireAdmin`                       | Чанковая S3 multipart-загрузка (16 МБ/часть) для крупных аудио/видео/документов (обход 100 МБ CF)             |
| `PATCH /DELETE /api/admin/r2/files/[id]`  | `requireAdmin` / `requireFullAdmin`  | Обновление `originalName`/`alt`/`tags` или безопасное удаление неиспользуемого файла                          |
| `POST /api/admin/r2/sync`                 | `requireFullAdmin`                   | Индексация существующего бакета R2 в `media_assets` (in-place без переноса ключей)                            |
| `GET /api/admin/r2/orphans`               | `requireFullAdmin`                   | Превью неиспользуемых файлов (`scope=user_uploads\|all`, старше 24 ч) в R2/локальном хранилище                |
| `POST /api/admin/r2/orphans`              | `requireFullAdmin`                   | Удаление неиспользуемых файлов (`scope=user_uploads\|all`, старше 24 ч); CSRF `isTrustedRequest`              |
| `POST /api/telegram/webhook`              | secret header                        | chat_member; 64 КиБ; дедуп 24 ч                                                                               |
| `POST /api/link-preview`                  | user + admin/подписка                | OG-превью; 20/мин; allowlist хостов, проверка DNS/IP, ≤3 редиректа, 512 КиБ                                   |
| `GET /api/chapters/[id]/illustrations`    | нет (admin видит и неопубликованные) | Тайминги иллюстраций и моменты главы (`?versionId=`)                                                          |
| `GET /api/chapters/[id]/most-replayed`    | нет (admin видит и неопубликованные) | `?versionId=`; 100 нормализованных buckets или `null` при <5 сессий; `{buckets,sessionCount}` (Most Replayed) |
| `GET/POST /api/moments/submissions`       | auth (`canUserSubmitTimecodes`)      | Мои заявки / отправка предложения таймкода на модерацию (20/час, Origin-проверка)                             |

### 4.1. Публичные ссылки на фрагменты (clips)

| Метод  | Путь            | Назначение                          | Доступ               |
| ------ | --------------- | ----------------------------------- | -------------------- |
| GET    | /bookmarks/[id] | Публичная страница фрагмента (SSR)  | только isPublic=true |
| GET    | /api/clips      | Список ссылок текущего пользователя | auth                 |
| POST   | /api/clips      | Создать/переиспользовать ссылку     | auth + подписка      |
| PATCH  | /api/clips/[id] | Изменить диапазон/заметку/видимость | владелец или admin   |
| DELETE | /api/clips/[id] | Удалить ссылку                      | владелец или admin   |

Таблицы: shared_clips, shared_clip_views; миграции 0039, 0040.

## 5. Серверные модули

| Файл                                | Ответственность                                                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/hooks.server.ts`               | seed; auth → locals; блокировка аккаунта; `X-Robots-Tag`; rate limit admin/API; CSP/security; `recordAppError`; метрики                                      |
| `src/lib/server/auth.ts`            | better-auth: Telegram OIDC + Discord, `cookiePrefix`/`cookieDomain`, trusted proxy IP, linking, subscription hooks                                           |
| `src/lib/server/auth-cookies.ts`    | Очистка и определение сессионных cookie с учётом `BETTER_AUTH_COOKIE_PREFIX` и `BETTER_AUTH_COOKIE_DOMAIN`                                                   |
| `src/lib/server/bookmark-id.ts`     | Проверка и безопасная перегенерация конфликтующих ID закладок при синхронизации                                                                              |
| `src/lib/server/robots.ts`          | Генерация `/robots.txt` с учётом `DISALLOW_INDEXING`                                                                                                         |
| `src/lib/server/error-logs.ts`      | Дедуплицированная запись серверных и клиентских ошибок в `app_error_logs` (`error-log-utils.ts` для чистых правил)                                           |
| `src/lib/server/admin.ts`           | `isAdminRole` (admin/author), `requireAdmin`, `requireFullAdmin`                                                                                             |
| `db/index.ts`                       | postgres-js + Drizzle, shutdown                                                                                                                              |
| `db/schema.ts`                      | 37 доменных таблиц + relations                                                                                                                               |
| `db/auth.schema.ts`                 | 4 auth-таблицы; роль, `includeInStats`                                                                                                                       |
| `db/seed.ts`                        | 2 книги/4 тома/10 глав/4 иллюстрации; `published:true`                                                                                                       |
| `db/errors.ts`                      | `isUniqueViolation` (23505)                                                                                                                                  |
| `broadcasts.ts`                     | Состояние live/replay, доступ, слушатели, чат, реакции, иллюстрации, прогресс, кэши                                                                          |
| `subscriptions/config.ts`           | Цена, Telegram/Discord/Boosty-конфиг                                                                                                                         |
| `subscriptions/domain` (client lib) | Дни/цена, стекинг, lifetime, block/revoke, summary                                                                                                           |
| `subscriptions/entitlement.ts`      | Grant/revoke/restore/block, source state, события, summary                                                                                                   |
| `subscriptions/balance-billing.ts`  | Ленивое списание полных дней с донат-баланса, история `balance_charge`                                                                                       |
| `subscriptions/pricing.ts`          | Цена, пересчёт остатка, уведомления                                                                                                                          |
| `subscriptions/reports.ts`          | Донаты, доход, активные подписчики                                                                                                                           |
| `subscriptions/sources.ts`          | Проверка Telegram-группы/Discord-роли, webhook                                                                                                               |
| `subscriptions/ledger.ts`           | `donorKey`, idempotency                                                                                                                                      |
| `subscription-access.ts`            | `canCreateCommunityBroadcast` / `canManageCommunityBroadcast` с учётом срока подписки                                                                        |
| `ton-address.ts`                    | Raw/friendly TON-адреса, валидация                                                                                                                           |
| `site-content.ts`                   | Страницы about/support/community, переводчики, sanitize, defaults                                                                                            |
| `crypto-donations.ts`               | Сканер TON-переводов на адреса поддержки → `donation_ledger`, memo → note                                                                                    |
| `site-settings.ts`                  | `site_settings` media/mirrors/uploads/features, direct URL                                                                                                   |
| `integrations/status.ts`            | Статус Telegram/Discord                                                                                                                                      |
| `telegram/api.ts`, `discord/api.ts` | Bot API клиенты                                                                                                                                              |
| `og-preview.ts`                     | SSRF-safe OG-парсер                                                                                                                                          |
| `feedback.ts`                       | safe redirect                                                                                                                                                |
| `storage/r2.ts`                     | R2, sharp/WebP/blurhash, media library, document, configurable maxBytes, delete                                                                              |
| `storage/r2-orphans.ts`             | Проверка ссылок по нормализованному ключу (`deleteUnusedStorageMedia`), lifecycle аватаров/обложек трансляций и очистка осиротевших `avatars/`/`broadcasts/` |
| `metrics.ts`                        | Prometheus-счётчики                                                                                                                                          |
| `analytics/stats.ts`                | Даты, ID, валидация                                                                                                                                          |
| `logger.ts`                         | `createLogger`                                                                                                                                               |

## 6. Клиентские модули

### 6.1. Данные/синхронизация

`client/db/index.ts` (Dexie v10, 16 stores), `hydrate.ts`, `syncState.ts`,
`useLiveQuery.svelte.ts`; `services/{syncService,syncPolicy,mappers,likeService,
bookmarkService,bookmarkSync,progressSync,historyService,historyPolicy,
listeningTracker,broadcastProgressSync,preferencesSync,guestAdoption}`,
`client/ui-cookies.ts` (parent-domain SSR cookies темы/сайдбара),
`client/legacy-cleanup.ts` (одноразовая очистка остатков Nuxt PWA),
`client/push-notifications.ts` (PushManager subscribe/unsubscribe, permission, VAPID key).

### 6.2. Трансляции

- `client/broadcast-player.ts` — проверка удаления, resume replay.
- `client/broadcast-chat.ts` — сохранение/чтение чата в Dexie.
- `client/services/broadcastProgressSync.ts` — батч 15 с, owner-aware, `pagehide` beacon.
- `service-worker.ts` — navigation cache, offline-manifest, Web Push `push`/`notificationclick` (silent/Urgency low учтены в payload); auth-страницы
  network-first, auth redirect пробрасывается в браузер, а не подменяется
  offline-shell; auth-кэш очищается после входа/смены пользователя;
- `client/page-cache.ts` — единый denylist для SW и `afterNavigate`;
  `client/offline-pages.svelte.ts` — кэш страниц/медиа, auth-страницы обновляются
  при смене пользователя;
  `client/wallet-link.ts`, `client/ton-wallet-state.svelte.ts` — привязка TON/Walt;
  `utils/format.ts` — `formatStatNumber` (до 1 знака, ru-RU).
- `lib/broadcasts/domain.ts` — kind, canReplay/canJoinLive, chat validation, константы.
- `lib/broadcasts/moments.ts`, `lib/server/broadcast-moments.ts` — `BroadcastProgramMoment[]` по всем items (локальный `showAtSeconds` + program time, caption, item title).
- `lib/broadcasts/progress-markers.ts` — чистые program-маркеры закладок/моментов/иллюстраций, диапазоны, near-hit, reached/revealed; тесты `progress-markers.test.ts`.
- `lib/broadcasts/program-bar.ts` / `BroadcastProgramSeekBar.svelte` — program bar с маркерами, динамическим tooltip (тип/название/глава/caption) и preview при drag (`broadcast:program-preview`).

### 6.3. Auth/аккаунты/загрузки

`session.svelte.ts`, `auth-storage.ts` (без токена), `accounts.svelte.ts`,
`authClient.ts`, `providers.ts`, `downloads/downloadManager.svelte.ts`,
`downloads/downloadUtils.ts`.

### 6.4. Плеер/медиа/утилиты

`audio-store.svelte.ts`, `html-audio.ts`, `audio-queue.ts`,
`audio-version.ts` (`opfsAudioFileName`, `broadcastProgressKey`),
`utils/mirror.ts` (конфигурируемые зеркала), `color.ts`, `telegram.ts`,
`safeRedirect.ts`, `time.ts`, `format.ts`, `pagination.ts`, `validation.ts`,
`slugify.ts`, `volume/illustration-lock.ts`, `delete-confirm.ts`,
`constants/strings.ts`, `settings/values.ts`, `actions/inview.ts`,
`client/analytics.ts`, `types/site.ts`, `types/showcase.ts`.

### 6.5. Браузерные хранилища

| Хранилище    | Содержимое                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ |
| localStorage | auth session/accounts, `audio:ui:store`, seek/rate/auto/wake, mirror, videoBackgroundPlaying, `book-etag:*`, `LOG_LEVEL` |
| Dexie        | 16 stores (§9)                                                                                                           |
| OPFS         | аудио; безопасные имена `opfsAudioFileName`                                                                              |
| CacheStorage | pages-cache, pages-auth-cache, audio-cache, video-cache-v2, app-assets, precache                                         |

## 7. Компоненты

- Каркас: `header/AppNavigation` (сворачиваемый десктоп-сайдбар; состояние — cookie `sidebar_collapsed`, ширина и компактная разметка применяются до отрисовки) + мобильный Sheet, `ThemeSwitchButton`; `layout/AppBreadcrumbs`.
- Закладки: `bookmarks/BookmarkEditorModal` (таймкод, конец фрагмента, заметка, превью).
- Плеер: `audio/GlobalPlayer`, `Download`, `TimecodeInput`; `ui/audio/provider`; `ui/audio/player/*`.
- Контент: `volume/Volume*`, `comments/*`, `share/*`, `seo/*`, `showcase/*`.
- Трансляции/сайт: `broadcasts` внутри страницы; live/scheduled-карточки — в `header/AppNavigation`.
- Общие: `common/BlurhashImage`, `common/UserAvatar`, `ListFilterBar`, `CryptoIcon`,
  `SocialIcon`; `icons/TelegramIcon`, `DiscordIcon`. `UserAvatar` — единый круглый
  аватар с fallback-инициалом; при `premium=true` рисует золотую рамку и бейдж `∞`.
  URL выбирается через `resolveUserAvatarSrc` (customAvatar → image → telegramAvatar →
  discordAvatar).
- Поддержка: `support/{SupportBlock,CryptoWalletCard,SupportCardModal,TelegramWalletCard,TelegramWalletModal}`.
  В QR-модалке GRAM/TON при подключённом Telegram/Walt-кошельке
  показывается кнопка перехода в это приложение с адресом получателя
  (`tg://sendgrams?to=...`; для Walt — `https://t.me/walt/start?startapp=send`
  без адреса, потому что Walt не поддерживает его предзаполнение).
- Админка: `admin/ConfirmDeleteForm`, `admin/content/{BookDialog,ChapterDialog,
IllustrationDialog,ImageField,VideoField,VolumeCreateDialog,VolumeForm,
MediaLightbox,R2FilePicker,HomeMediaPositionEditor}`, `admin/site/{BenefitIconSelect,CryptoCoinSelect,
CryptoNetworkSelect,SocialIconSelect,SocialLinksEditor}`, `admin/ads/{AdBannerEditor,AdScheduleEditor}`.
- Реклама: `ads/AdSlot` (custom / Яндекс РСЯ / iframe, скрытие для подписчиков).
- UI: 28 каталогов, 157 `.svelte`, 27 barrel'ов; новые brand-icons (Bitcoin,
  Ethereum, Github, Gram, Tether, Tron, Vk, Xaut); корневого `ui/index.ts` нет.

## 8. База данных (44 таблицы)

### 8.1. Контент, пользователь и активность (19)

`books`, `volumes` (+ `published`), `chapters` (+ `published`), `audio_versions`,
`chapter_audio_versions`, `illustrations`, `chapter_illustrations` (legacy),
`chapter_moments`, `moment_submissions`, `media_assets`,
`listening_progress`, `listening_history`, `volume_likes`, `chapter_likes`,
`bookmarks`, `listening_sessions` (+`has_heatmap_data`), `listening_heatmap_buckets`, `daily_listening_stats`, `user_preferences` (+ `chapter_notifications`, `payment_notifications`, `system_notifications`, `proposal_notifications`, `broadcast_official_notifications`, `broadcast_community_notifications`, `telegram_notifications`, `telegram_quiet`),
`app_error_logs`, `notifications` (уведомления: new_chapter/payment/system/proposal/broadcast_official/broadcast_community, title/body/href/image_url/dedupe_key), `push_subscriptions` (Web Push endpoints, per-device `quiet`), `telegram_deliveries` (Telegram-очередь доставки + snapshot `buttons`), `telegram_file_cache` (file_id фото).

Ключевые изменения:

- `volumes.volume_number` nullable для неофициальных томов; `sort_order`
  задаёт позицию независимо от номера; `display_label` заменяет «Том N»,
  `badge_label` — дополнительный бейдж («Фанфик» и т.п.).
- `chapters.parent_chapter_id` объединяет несколько аудиофайлов в одну главу;
  `chapters.part_order` задаёт порядок частей, а `chapter_number` остаётся
  исходной нумерацией.
- `user.custom_name` / `user.custom_avatar` переопределяют имя и аватар
  платформы; `name`/`image` и Telegram/Discord-поля сохраняются отдельно.
- `chapters.published` boolean NOT NULL default false; миграция 0027 выставила true
  существующим; API/SSR отдают только опубликованные.
- `volumes.published` boolean NOT NULL default true (миграция 0057); новый том из
  админки/действия по умолчанию `false`. Каталог, `/api/books/[bookId]`, SSR,
  sitemap и офлайн-манифест отдают только опубликованные тома; прямой URL тома —
  404 для не-админа (admin/author видят черновики и свичер в `VolumeForm`).
- `chapter_illustrations`: `id`, `chapter_id`, `illustration_id`,
  `show_at_seconds double`, `sort_order`; unique(chapter, illustration).
- `listening_sessions.user_id` и `daily_listening_stats.user_id` — FK
  `ON DELETE SET NULL` (статистика сохраняется после удаления пользователя).
- `user_visit_days`: PK `(user_id, date)` — календарь заходов для стрика
  посещений (дата по Москве); миграция 0057 заполняет его днями из
  `daily_listening_stats`, а `scripts/backfill-activity-days.ts` — всеми
  историческими сигналами активности после регистрации (сессии, прослушивания,
  лайки, закладки, донаты, трансляции, чтение уведомлений, настройки, push).
  Стрик глав — union дат `daily_listening_stats`, `listening_sessions.started_at`
  и `listening_history.started_at/ended_at`.

### 8.2. Сайт (3)

- `site_pages`: key PK (`about/support/community`, CHECK), title, intro, content,
  data jsonb, updated_at.
- `site_settings`: key PK (`media`, `mirrors`), value jsonb, updated_at.
- `translators`: id, name, role, description, url, links jsonb, user_id FK SET NULL,
  enabled, sort_order, timestamps.

### 8.3. Трансляции (13)

| Таблица                     | Колонки                                                                                                                                                                                                                                                                                                                                                             | Ключи                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `broadcasts`                | id 36, chapter_id FK, title, description, cover_url, cover_blurhash, scheduled_start_at, started_at, ended_at, save_recording, publish_after_end, chat_enabled, chat_slow_mode_seconds, pinned_message_id, published_at, created_by, host_user_id, playback_position_seconds, playback_updated_at, playback_playing, active_illustration_id, version_id, timestamps | PK; idx chapter/start/published/host       |
| `broadcast_messages`        | id 36, broadcast_id FK, user_id FK SET NULL, body, offset_seconds, reply_to_id/name/body, link_url/title/description/image, tagged_illustration_ids jsonb, tagged_moment_keys jsonb, edited_at, sticker_id, gif_id, deleted_at, deleted_by, created_at                                                                                                              | idx(broadcast, created_at), active partial |
| `broadcast_chat_mutes`      | broadcast_id FK, user_id FK, muted_by FK SET NULL, expires_at, reason, created_at                                                                                                                                                                                                                                                                                   | PK(broadcast,user); idx broadcast          |
| `broadcast_listeners`       | broadcast_id, user_id, joined_at, last_seen_at, left_at                                                                                                                                                                                                                                                                                                             | PK(broadcast,user); idx last_seen          |
| `broadcast_illustrations`   | id, broadcast_id, illustration_id, show_at_seconds int, sort_order                                                                                                                                                                                                                                                                                                  | unique; **legacy/unused** после 0033       |
| `broadcast_reactions`       | message_id, user_id, emoji, created_at                                                                                                                                                                                                                                                                                                                              | PK(message,user,emoji)                     |
| `broadcast_reaction_emojis` | emoji PK, sort_order, created_at — админский список реакций                                                                                                                                                                                                                                                                                                         | PK(emoji)                                  |
| `broadcast_sticker_packs`   | id, title, cover_sticker_id, is_active, sort_order, created_at                                                                                                                                                                                                                                                                                                      | PK; order                                  |
| `broadcast_stickers`        | id, pack_id FK cascade, media_url, media_type webp/tgs/webm, emoji, is_active, sort_order, created_at                                                                                                                                                                                                                                                               | idx(pack, sort)                            |
| `broadcast_gif_packs`       | id, title, cover_gif_id, is_active, sort_order, created_at                                                                                                                                                                                                                                                                                                          | PK; order                                  |
| `broadcast_gifs`            | id, pack_id FK set null, title, media_url, is_active, sort_order, created_at                                                                                                                                                                                                                                                                                        | idx(pack, sort), PK; order                 |
| `broadcast_views`           | id, broadcast_id, user_id SET NULL, kind, started_at, last_seen_at                                                                                                                                                                                                                                                                                                  | idx broadcast/start, user/kind             |
| `broadcast_progress`        | user_id, broadcast_id, kind live/replay, position_seconds, is_completed, updated_at                                                                                                                                                                                                                                                                                 | PK(user,broadcast); idx                    |

### 8.4. Подписки (8)

| Таблица                      | Назначение                                                                                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `subscriptions`              | PK user_id; manual_expires_at, is_lifetime, revoked_at/remaining, blocked_at/reason/remaining, updated_by                                           |
| `subscription_sources`       | PK(user,provider); provider telegram/discord, external_id, active, checked_at, last_error, metadata                                                 |
| `subscription_events`        | Аудит: type (`grant`, `balance_charge`, ...), source, days, amount_rub, price_per_day, before/after expiry/lifetime, provider/external, admin, note |
| `donation_ledger`            | id uuid PK, donor_key, user_id SET NULL, amount_rub >0, price_per_day, source, idempotency_key UNIQUE                                               |
| `subscription_settings`      | id PK (singleton), price_per_day def 7, auto_grant_new_users, auto_grant_days (1–36500), updated_by                                                 |
| `subscription_price_changes` | old/new price, scope all/new, admin, created_at                                                                                                     |
| `subscription_price_notices` | user+change unique; old/new, scope, dismissed_at/reason                                                                                             |
| `user_crypto_wallets`        | user_id FK, network, address/raw address, appName, created_at; raw-address unique                                                                   |

### 8.5. Auth (4)

`user` (role `user|admin|author`, `timecode_access` `default|whitelist|blacklist`, `include_in_stats`), `session`, `account`
(индекс provider+account), `verification`.

### 8.6. Миграции (56)

`0000–0014` — базовая часть (15 миграций): схема, провайдеры, listening/
analytics, версии озвучки, видео/порядок/главная; `0005` — no-op.

| Миграция | Содержимое                                                                                                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0015`   | subscriptions, subscription_sources, subscription_events, индекс account(provider,account)                                                                                                         |
| `0016`   | price settings/changes/notices, `subscription_events.price_per_day`                                                                                                                                |
| `0017`   | revoked/blocked поля                                                                                                                                                                               |
| `0018`   | donation_ledger                                                                                                                                                                                    |
| `0019`   | user.include_in_stats                                                                                                                                                                              |
| `0020`   | analytics user_id → ON DELETE SET NULL                                                                                                                                                             |
| `0021`   | site_pages, translators                                                                                                                                                                            |
| `0022`   | site_pages.data                                                                                                                                                                                    |
| `0023`   | translators.links                                                                                                                                                                                  |
| `0024`   | translators.enabled                                                                                                                                                                                |
| `0025`   | translators.user_id                                                                                                                                                                                |
| `0026`   | site_settings                                                                                                                                                                                      |
| `0027`   | chapters.published (backfill true), broadcasts/messages/listeners/illustrations/views                                                                                                              |
| `0028`   | broadcast_reactions                                                                                                                                                                                |
| `0029`   | broadcasts.cover_blurhash                                                                                                                                                                          |
| `0030`   | OG-превью в сообщениях                                                                                                                                                                             |
| `0031`   | reply_to_*                                                                                                                                                                                         |
| `0032`   | tagged_illustration_ids                                                                                                                                                                            |
| `0033`   | chapter_illustrations + backfill из broadcast_illustrations                                                                                                                                        |
| `0034`   | broadcast_progress                                                                                                                                                                                 |
| `0035`   | индексы listeners/views/broadcasts/chapter_illustrations                                                                                                                                           |
| `0036`   | `volumes.display_label`, `chapters/chapter_audio_versions.audio_size_bytes`                                                                                                                        |
| `0037`   | `listening_history` (сессии прослушивания)                                                                                                                                                         |
| `0038`   | `user.show_in_donors_list`, `user.show_donation_amount`                                                                                                                                            |
| `0041`   | community broadcasts: `host_user_id`, host playback, `active_illustration_id`                                                                                                                      |
| `0042`   | `broadcast_messages.offset_seconds`                                                                                                                                                                |
| `0043`   | `broadcasts.version_id`                                                                                                                                                                            |
| `0044`   | `volumes.badge_label` — необязательная метка тома                                                                                                                                                  |
| `0045`   | nullable `volumes.volume_number` + `sort_order`, перенумерация официальных томов                                                                                                                   |
| `0046`   | позиции фона главной для мобильных: image/video × portrait/landscape                                                                                                                               |
| `0047`   | `chapters.parent_chapter_id` — части одной большой главы                                                                                                                                           |
| `0048`   | `user.custom_name`, `user.custom_avatar` — пользовательский профиль                                                                                                                                |
| `0049`   | `chapters.part_order` — явный порядок частей                                                                                                                                                       |
| `0050`   | `user_crypto_wallets` — привязанные TON-кошельки пользователя                                                                                                                                      |
| `0051`   | `subscription_settings.auto_grant_new_users` / `auto_grant_days` — подписка новым пользователям                                                                                                    |
| `0052`   | `user_crypto_wallets.verified_at` — подтверждение владения кошельком через ton_proof                                                                                                               |
| `0053`   | `shared_clips` / `chapters` дополнительные поля                                                                                                                                                    |
| `0054`   | `user_preferences`, `broadcast_chat_mutes`, `broadcasts`/`broadcast_messages` модерация, `app_error_logs`                                                                                          |
| `0055`   | `media_assets`, `chapter_moments` (с копированием `chapter_illustrations` с сохранением UUID), `moment_submissions`, `user.timecode_access`, `user_preferences.last_player_state/field_timestamps` |
| `0056`   | `chapter_audio_versions.telegram_post_url` — Telegram-пост архивной озвучки                                                                                                                        |
| `0062`   | `broadcast_messages.tagged_moment_keys`, `broadcast_messages.edited_at` — моменты-вложения и правка сообщений                                                                                      |
| `0063`   | `broadcast_reaction_emojis`, `broadcast_sticker_packs`, `broadcast_stickers`, `broadcast_gifs`; `broadcast_messages.sticker_id/gif_id`; дефолтные реакции                                          |
| `0064`   | `broadcast_gif_packs`; `broadcast_gifs.pack_id`; `broadcast_stickers.is_active`; перенос существующего GIF в набор                                                                                 |
| `0065`   | `broadcast_sticker_packs.cover_sticker_id`, `broadcast_gif_packs.cover_gif_id`, `broadcast_stickers.emoji`; обложки и emoji поиска                                                                 |
| `0066`   | `notifications` (персональные уведомления о новых главах), `user_preferences.chapter_notifications`; fan-out при публикации главы/тома                                                             |
| `0067`   | `notifications`: nullable `chapter_id`, `title`, `body`, `href`, `image_url`, `dedupe_key` (backfill + unique user/dedupe); важные уведомления платежей/системы                                    |
| `0068`   | `push_subscriptions` (Web Push endpoint/p256dh/auth), `user_preferences.payment_notifications/system_notifications/push_notifications/push_quiet`                                                  |
| `0069`   | drop `notifications_user_kind_chapter_unique`; повторные examples с новым `dedupe_key` (реальная дедупликация глав остаётся по user+dedupe)                                                        |
| `0070`   | `push_subscriptions.device_key`; стабильный ключ браузера, дедупликация устройств после сброса кэша                                                                                                |
| `0071`   | `telegram_deliveries` outbox (rate-limit/retry), prefs `proposal_notifications`, `broadcast_notifications`, `telegram_notifications`, `telegram_quiet`                                             |
| `0072`   | split `broadcast_notifications` → `broadcast_official_notifications`, `broadcast_community_notifications` (backfill)                                                                               |
| `0073`   | `telegram_deliveries.button_url` для inline-кнопки Telegram                                                                                                                                        |
| `0074`   | `telegram_deliveries.image_url` + `telegram_file_cache` (sha256 URL → Telegram file_id)                                                                                                            |
| `0075`   | `listening_heatmap_buckets` (100 взвешенных bucket'ов chapter+version) + `listening_sessions.has_heatmap_data`                                                                                     |
| `0076`   | per-device `push_subscriptions.quiet` (из `user_preferences.push_quiet`); удалены глобальные `push_notifications`/`push_quiet`; `telegram_deliveries.buttons` — snapshot inline-кнопок             |

### 8.7. Seed

2 книги (`mushoku_tensei`, `overlord`), 4 тома, 10 глав (`published:true`),
4 иллюстрации; все главы — `/audio/sample.mp3`, 1123 с. Идемпотентно,
`onConflictDoNothing`; вызывается при старте и на `/api/books*`.

## 9. Dexie (16 stores, v10)

| Store                                                         | PK              | Индексы                                                   |
| ------------------------------------------------------------- | --------------- | --------------------------------------------------------- |
| books, volumes, chapters, chapterAudioVersions, illustrations | id              | см. код                                                   |
| chapterMoments                                                | id              | chapterId, versionId, [chapterId+versionId] (v9)          |
| progress                                                      | chapterId       | broadcast progress key `broadcast-progress:<id>`          |
| history                                                       | id              | chapterId, versionId, endedAt, [chapterId+versionId] (v8) |
| volumeLikes, chapterLikes, bookmarks, meta                    | соответствующие | —                                                         |
| downloads                                                     | chapterId       | status                                                    |
| broadcastChats                                                | broadcastId     | chapterId, savedAt (v5)                                   |
| broadcastReplays                                              | broadcastId     | savedAt, revision (v10)                                   |
| syncQueue                                                     | ++id            | action, timestamp, ownerUserId (v3)                       |

Версии: v1 база; v2 meta; v3 owner; v4 версии озвучки; v5 broadcastChats;
v6 перенос broadcast progress на отдельный ключ; v7 `history` (посессионная
история); v8 составной индекс `history [chapterId+versionId]`; v9 `chapterMoments`;
v10 `broadcastReplays` — снимок опубликованной multi-chapter записи (state meta, items,
segments, чат, pinned, revision, savedAt, url, уникальные audioFiles). Запись
`downloads` с `kind: 'broadcast-replay'` и синтетическим ключом
`broadcast-replay:<broadcastId>` хранит статус/прогресс/`completedAudioKeys`/`stale`.
`SyncItem.action` — 11 действий (включая `UPDATE_PREFERENCES`).

## 10. Конфигурация

`vite.config.ts` (Tailwind v4, adapter-node, runes, PWA injectManifest,
register:false, allowedHosts, `ssr.noExternal:['bits-ui']`), `playwright.config.ts`
(4173), `drizzle.config.ts`, `tsconfig.json`, `eslint.config.js`,
`prettier.config.js`, `components.json`, `pnpm-workspace.yaml`, `.npmrc`
(`engine-strict`), `.nvmrc` (26), `server.js`, `dynamic/dev.yaml` (5173/5174).

## 11. Окружение

### 11.1. Читается кодом

`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_ALLOWED_HOSTS`,
`BETTER_AUTH_FALLBACK_URL`, `BETTER_AUTH_COOKIE_DOMAIN`,
`BETTER_AUTH_COOKIE_PREFIX`, `BETTER_AUTH_URL` (fallback в link-preview),
`DISALLOW_INDEXING`, `DISCORD_CLIENT_ID/SECRET`, `DISCORD_BOT_TOKEN`,
`DISCORD_GUILD_ID`, `DISCORD_SUBSCRIBER_ROLE_IDS`, `TELEGRAM_BOT_TOKEN`,
`TELEGRAM_OIDC_CLIENT_ID/SECRET`, `TELEGRAM_SUBSCRIPTION_CHAT_ID`,
`TELEGRAM_WEBHOOK_SECRET`,
`R2_ACCOUNT_ID/ACCESS_KEY_ID/SECRET_ACCESS_KEY/BUCKET_NAME/PUBLIC_URL`,
`PRIMARY_FILES_HOST`, `RU_FILES_HOST`, `MEDIA_DIRECT_BASE_URL`,
`LOCAL_UPLOAD_DIR`, `NODE_ENV`, `LOG_FORMAT`, `METRICS_TOKEN`,
`MEDIA_CACHE_DIR`, `MEDIA_CACHE_MAX_BYTES`, `PORT`, `HOST`,
`SHUTDOWN_TIMEOUT`, `PUBLIC_SITE_URL`, `PUBLIC_UMAMI_HOST/HOST_RU/WEBSITE_ID`,
`UMAMI_HOST`, `UMAMI_HOST_RU`, `UMAMI_WEBSITE_ID`, `MIGRATIONS_FOLDER`, `SKIP_MIGRATIONS`,
`ALLOW_AUTH_SCHEMA_OVERWRITE`, `SOURCE_R2_BUCKET`, `CI`,
`TELEGRAM_API_BASE_URL`, `DISCORD_API_BASE_URL`, `WEBHOOK_LOCAL_PORT`.

### 11.2. Только compose/фреймворк

`APP_HOST`, `APP_HOST_RU`, `APP_IMAGE_TAG`, `ORIGIN`, `BODY_SIZE_LIMIT`,
`PROTOCOL_HEADER`, `HOST_HEADER`, `ADDRESS_HEADER`, `XFF_DEPTH`, `COMPOSE_FILE`,
`POSTGRES_*`, `UMAMI_APP_SECRET`, `ACME_EMAIL`.

`.env.example` — 46 имён; `PUBLIC_SITE_URL`, `MEDIA_CACHE_MAX_BYTES`,
`UMAMI_WEBSITE_ID` читаются, но в примере отсутствуют.

## 12. Скрипты (25)

`dev`, `build`, `preview`, `prepare`, `check`, `check:watch`, `lint`,
`format`, `test:e2e`, `test:docker`, `test:docker:down`, `test`, `dev:all`,
`docker:up`, `docker:down`, `docker:logs`, `db:push`, `db:seed`,
`db:generate`, `db:migrate`, `db:studio`, `auth:schema`, `test:unit`,
`test:coverage`, `admin:grant`, `icons:generate`.

## 13. Статика

`static/`: `audio/sample.mp3`, `audio/volume-complete.mp3`, `img/*.webp`,
`video/*.webm`, `qr/*.svg`, PWA-иконки/screenshots, `favicon.ico`,
`favicon-16x16.png`, `favicon-32x32.png`, `mstile-150x150.png`. `static/uploads/` —
gitignored dev-fallback. Всего 27 файлов (`robots.txt` перенесён в динамический
route `/robots.txt`).

Иконки приложения генерируются из `assets/appstore-images` командой `pnpm icons:generate`; вручную `static/pwa-*`, `apple-touch-icon-*`, `maskable-icon-*`, `favicon*` и `mstile-*` не редактировать.

## 14. Внешние сервисы

| Сервис                 | Использование                                                   |
| ---------------------- | --------------------------------------------------------------- |
| Telegram OIDC          | Вход                                                            |
| Telegram Bot API       | Подписка: getChatMember, webhook, setWebhook                    |
| Discord OAuth2/Bot API | Вход и проверка роли подписчика                                 |
| Boosty                 | Внешняя подписка; приложение не хранит токены и не вызывает API |
| Cloudflare R2          | Медиа и библиотека файлов                                       |
| Umami                  | Опциональная аналитика                                          |
| PostgreSQL 18          | БД                                                              |
| Traefik                | HTTPS/reverse proxy                                             |
| mkcert/openssl         | Локальные сертификаты                                           |

## 15. Тесты и CI

- Unit: 105 файлов, 684 тестов; см. TESTING.
- E2E: 10 файлов, 60 прогонов; preview 4173.
- CI: Postgres 18, Node 26, pnpm 11.7.0; `lint`, `check`, `test:unit`,
  `db:migrate`, `db:generate`, drift-check, `seed`, `build`, Playwright
  `--workers=1`.

## 16. Где что менять

| Задача         | Файлы                                                                               |
| -------------- | ----------------------------------------------------------------------------------- |
| Текст UI       | `constants/strings.ts` + страница                                                   |
| Поле контента  | `schema.ts` → миграция → admin/content → mappers/Offline* → api/books               |
| Новый API      | `src/routes/api/.../+server.ts` + тест                                              |
| Новая страница | `+page.svelte` (+ `+page.server.ts`)                                                |
| Синхронизация  | `SyncItem.action` → сервис → flush → `/api/user/sync`                               |
| Трансляции     | `server/broadcasts.ts`, `lib/broadcasts/domain.ts`, broadcast API, admin/broadcasts |
| Подписки       | `server/subscriptions/*`, `/subscription`, admin/subscriptions, admin/users         |
| Сайт           | `server/site-content.ts`, `site-settings.ts`, admin/site                            |
| Плеер          | `audio-store`, `html-audio`, provider, GlobalPlayer                                 |
| Офлайн-аудио   | downloadManager, html-audio, service-worker                                         |
| PWA            | vite.config.ts, service-worker.ts, +layout.svelte                                   |
| Auth           | server/auth.ts, client/*, routes/auth, profile                                      |
| Админка        | routes/admin/**, components/admin/**, r2.ts                                         |
| Деплой         | Dockerfile*, compose*.yml, dynamic/, scripts/                                       |

## 17. Особенности реализации

1. Rate limit'ы in-memory: sync 120/мин, analytics 60/мин (+120 анонимных
   сессий/час на IP), admin/API admin 30/мин,
   чат 5/10 с, link-preview 20/мин, проверка подписки — cooldown 20 с.
2. `broadcasts` kind вычисляется лениво; live = `startedAt + duration`; replay
   только при `saveRecording && publishedAt`.
3. `broadcast_illustrations` и `chapter_illustrations` — legacy-таблицы; код читает
   `chapter_moments`.
4. `buildDailyStatId` — длина зависит от версии: 34 символа для default
   (4 части), 42 для именованной (5 частей); не хардкодить.
5. `syncBookDetails` гидрирует 5 таблиц через `Promise.all` — не атомарно.
6. `admin/users` использует SQL-пагинацию по 25 записей, `admin/content` — по 50
   при >100 главах/иллюстрациях; поиск limit 20/30.
7. `chapters.published` default false; seed и старт эфира публикуют главу.
   `volumes.published` default true в схеме; новый том из админки создаётся
   неопубликованным и скрыт из публичных API/SSR/каталога/sitemap/манифеста.
8. `page-cache` denylist общий для SW и `afterNavigate`: personal/subscription/
   broadcasts/api не кэшируются.
9. `opfsAudioFileName` кодирует версии; старые имена сохраняются для default.
10. CSP: script nonce (без `'unsafe-inline'`), style `'unsafe-inline'`; HSTS
    и `X-Robots-Tag` (при `DISALLOW_INDEXING=true`); CSRF — `Origin`/`Sec-Fetch-Site`
    в hooks, токенов нет.
11. R2-удаление — только в admin/content и admin/broadcasts.
12. `role=author` — доступ к контенту/админке, но не к управлению ролями/автором;
    его статистика исключается из админ-аналитики.
13. `/api/user/delete` обезличивает аналитику/донаты, удаляя сессии и ссылки
    администратора.
14. Блокировка подписки удаляет сессии и редиректит на `/auth?blocked=1`.
15. Новые загрузки хранятся как `/api/media/...`; при выключенном проксировании
    `/api/media` отдаёт 302 на direct URL, при включённом — стримит.
