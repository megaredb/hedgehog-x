# OPERATIONS.md — запуск, окружение, тесты, деплой

Документ описывает, как поднять, проверить и выпустить приложение.
Архитектура — [ARCHITECTURE.md](ARCHITECTURE.md), карта — [PROJECT_MAP.md](PROJECT_MAP.md),
тесты — [TESTING.md](TESTING.md).

## 1. Требования

| Компонент           | Версия/примечание                                      |
| ------------------- | ------------------------------------------------------ |
| Node.js             | 26.x (`engines >=26 <27`, `.npmrc engine-strict=true`) |
| pnpm                | 11.x (`packageManager pnpm@11.7.0`)                    |
| PostgreSQL          | 18 (`postgres:18`)                                     |
| Docker + Compose    | БД, Traefik, Umami, e2e                                |
| mkcert/openssl      | HTTPS `*.hedgehog-inc.localhost`                       |
| Playwright Chromium | `pnpm exec playwright install chromium`                |

## 2. Окружение

### 2.1. Минимум

```dotenv
DATABASE_URL="postgres://root:mysecretpassword@localhost:5432/local"
BETTER_AUTH_SECRET="<32+ символа>"
BETTER_AUTH_ALLOWED_HOSTS="localhost,localhost:5173"
BETTER_AUTH_FALLBACK_URL="http://localhost:5173"
```

- `BETTER_AUTH_SECRET` ≥32; иначе падение на старте. `openssl rand -base64 32`.
- `DATABASE_URL` имеет fallback localhost в `db/index.ts`, но drizzle.config
  без него падает.
- `BODY_SIZE_LIMIT=550M` — для загрузок (Dockerfile/compose уже задают).
- Для dev-домена добавьте его в `BETTER_AUTH_ALLOWED_HOSTS`.

### 2.2. Все группы

| Группа          | Переменные                                                                                                                                                                                                                                                                                                  |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| БД              | `DATABASE_URL`                                                                                                                                                                                                                                                                                              |
| CI secrets      | `DEV_SSH_KEY`, `DEV_SSH_HOST`, `DEV_SSH_USER`, `DEV_SSH_KNOWN_HOSTS` (pinned host key, предпочтительно)                                                                                                                                                                                                     |
| Dev media       | `MEDIA_DIRECT_BASE_URL=''` — dev-R2 без публичного домена отдаётся через `/api/media`; переключатель «Через сайт» работает                                                                                                                                                                                  |
| Auth            | `BETTER_AUTH_SECRET`, `BETTER_AUTH_ALLOWED_HOSTS`, `BETTER_AUTH_FALLBACK_URL`, `BETTER_AUTH_COOKIE_DOMAIN`, `BETTER_AUTH_COOKIE_PREFIX`, `BETTER_AUTH_URL`; passkey: `PASSKEY_RP_ID` (иначе родитель из `BETTER_AUTH_COOKIE_DOMAIN`), `PASSKEY_ORIGINS` (доп. через запятую)                                |
| SEO/Индексация  | `DISALLOW_INDEXING` (`true` на dev/test/legacy — отдаёт `X-Robots-Tag: noindex, nofollow` и `Disallow: /` в `/robots.txt`)                                                                                                                                                                                  |
| Вход            | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_OIDC_CLIENT_ID/SECRET`, `DISCORD_CLIENT_ID/SECRET`                                                                                                                                                                                                                          |
| Подписка        | `TELEGRAM_SUBSCRIPTION_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_SUBSCRIBER_ROLE_IDS`; цена — в `/admin/users`                                                                                                                                                 |
| R2              | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`, `PRIMARY_FILES_HOST`, `RU_FILES_HOST`, `MEDIA_DIRECT_BASE_URL`                                                                                                                                              |
| Крипто-донаты   | `TON_RUB_RATE` (опционально), `TONCENTER_API_KEY`, `CRYPTO_DONATIONS_POLL_MS`                                                                                                                                                                                                                               |
| Медиа/логи      | `MEDIA_CACHE_DIR`, `MEDIA_CACHE_MAX_BYTES`, `LOG_FORMAT`, `METRICS_TOKEN`, `LOCAL_UPLOAD_DIR`                                                                                                                                                                                                               |
| Push            | `VAPID_PRIVATE_KEY` (base64url P-256 scalar), `VAPID_SUBJECT` (mailto/https), опц. `PUSH_ENDPOINT_ALLOWLIST` (suffixes через запятую) — без ключей push недоступен, UI показывает «не настроено»; в PaaS/Dokploy пробросить их в `environment` app-сервиса (`deploy/paas/compose.yaml`, `compose.prod.yml`) |
| Umami           | `PUBLIC_UMAMI_HOST`, `PUBLIC_UMAMI_HOST_RU`, `PUBLIC_UMAMI_WEBSITE_ID`, `UMAMI_HOST`, `UMAMI_HOST_RU`, `UMAMI_WEBSITE_ID`                                                                                                                                                                                   |
| Runtime         | `PORT`, `HOST`, `SHUTDOWN_TIMEOUT`, `NODE_ENV`, `CRON_SECRET` (Bearer для `/api/cron/worker`), `WORKER_URL`, `WORKER_INTERVAL_MS`                                                                                                                                                                           |
| Скрипты         | `MIGRATIONS_FOLDER`, `SKIP_MIGRATIONS`, `ALLOW_AUTH_SCHEMA_OVERWRITE`, `SOURCE_R2_BUCKET`, `TELEGRAM_API_BASE_URL`, `DISCORD_API_BASE_URL`, `WEBHOOK_LOCAL_PORT`                                                                                                                                            |
| Compose/Traefik | `APP_HOST`, `APP_HOST_RU`, `ORIGIN`, `POSTGRES_*`, `ACME_EMAIL`, `UMAMI_APP_SECRET`, `TRAEFIK_DASHBOARD_AUTH`, `COMPOSE_FILE`; `TELEGRAM_PUBLIC_ORIGIN` / `TELEGRAM_PUBLIC_ORIGIN_RU` — опциональные origin для inline-кнопок Telegram (по умолчанию `https://APP_HOST` / `https://APP_HOST_RU`)            |

`PUBLIC_SITE_URL` читается для trusted-host в link-preview, но в
`.env.example` отсутствует. `UMAMI_WEBSITE_ID` тоже читается, но не описан.
`BETTER_AUTH_URL` теперь используется как fallback host в link-preview.

Для Web Push задайте `VAPID_PRIVATE_KEY` и `VAPID_SUBJECT` в окружении приложения (см. `.env.example`).
Публичный VAPID-ключ выводится из приватного; клиент получает его из SSR `/settings`.
Push endpoints принимаются только для известных push-сервисов (Apple/Google/Mozilla/Windows);
`PUSH_ENDPOINT_ALLOWLIST` — аварийное расширение списка. На iOS Safari push работает только
для установленного на домашний экран PWA.
Push-включение и тихая доставка push — per-device (`push_subscriptions.quiet`); остальные
категории уведомлений, включая Telegram, синхронизируются между устройствами через
`POST /api/user/sync`. Подписи и зеркала inline-кнопок Telegram настраиваются в
`/admin/notifications` → «Кнопки Telegram».

### 2.3. Провайдеры входа

- Telegram OIDC: Redirect `https://<host>/api/auth/callback/telegram-oidc`.
- Discord: Redirect `https://<host>/api/auth/callback/discord`; scope
  `identify email guilds.members.read`.
- Без кредов приложение стартует, но провайдер не работает.
- В production redirect URI нужен для обоих доменов.

### 2.4. Подписка (Boosty через Telegram/Discord)

- `TELEGRAM_SUBSCRIPTION_CHAT_ID` — ID закрытой группы;
  `TELEGRAM_BOT_TOKEN` — бот должен быть админом группы.
- `DISCORD_GUILD_ID` + `DISCORD_SUBSCRIBER_ROLE_IDS` (через запятую) —
  сервер и роль подписчика; `DISCORD_BOT_TOKEN` рекомендуется, иначе
  используется OAuth-токен пользователя с `guilds.members.read`.
- `TELEGRAM_WEBHOOK_SECRET` + публичный HTTPS нужен для мгновенного
  обновления при входе/выходе из группы; без webhook — кнопка «Проверить
  статус» на `/subscription` или `/admin/users/integrations`.
- Локально webhook можно поднять через `scripts/serveo-webhook.mjs`
  (`WEBHOOK_LOCAL_PORT`, по умолчанию 5180) + serveo/ngrok; Telegram принимает
  только HTTPS.
- Цена дня задаётся на `/admin/users` и хранится в `subscription_settings`.
- Boosty API не вызывается; приложение проверяет членство/роль.

### 2.5. R2 и медиа

- Без R2 в dev файлы пишутся в `static/uploads`; в production загрузки
  запрещены (fail-fast).
- `R2_PUBLIC_URL` — база медиа; для работы переключателя используйте
  относительный `/api/media`. Новые загрузки сохраняются как `/api/media/...`
  независимо от режима; absolute CDN-URL не запекается в контент.
- `/admin/content` → «Медиа и загрузки» → «Сеть и зеркала»:
  `mediaProxyEnabled` и `mediaDirectBaseUrl`; свичеры сохраняются сразу.
  При выключенном proxy `/api/media` отдаёт 302 на direct URL, но сначала
  проверяет CDN через HEAD; если объекта там нет — 302 на signed R2 URL
  (6 ч, no-store). Иначе стримит Range и кэширует изображения
  (10 МиБ/файл, 100 МиБ total).
- `site_settings.mirrors` — CDN-хосты с ролями default/ru/none; клиент
  применяет их автоматически. При выключенном proxy кандидаты остаются только
  на зеркалах (без `/api/media`); сравнение hostname точное, а legacy
  `ru-dev-ru-files...` чинится при чтении. SSR выбирает RU-зеркало по Host
  заголовку запроса.

### 2.6. Umami

`PUBLIC_UMAMI_WEBSITE_ID`, `PUBLIC_UMAMI_HOST` и опциональный `PUBLIC_UMAMI_HOST_RU`
для клиента (на RU-домене выбирается `PUBLIC_UMAMI_HOST_RU` с fallback на основной
хост при ошибке загрузки; поддерживаются оба формата — `ru-umami.*` и `ru.umami.*`);
`UMAMI_HOST`/`UMAMI_APP_SECRET` для контейнера; без id скрипт не подключается.

### 2.7. TON Connect

Кнопка входа в TON-кошелёк находится на `/support`. Это только подключение
кошелька: аккаунт не привязывается, платежи не создаются.

- `PUBLIC_TONCONNECT_MANIFEST_URL` — необязательный публичный HTTPS-URL
  манифеста. Обычно пусто: приложение само отдаёт
  `/tonconnect-manifest.json` с учётом текущего origin и
  `X-Forwarded-Host/Proto`.
- `iconUrl` манифеста — `/tonconnect-icon?v=2`: route-handler отдаёт 180×180
  PNG (исходник — `static/apple-touch-icon-180x180.png`, без белой рамки)
  с `Access-Control-Allow-Origin: *` (статический `static/` adapter-node
  отдаёт без CORS, поэтому для кошельков иконка не загружалась).
- Для телефона откройте сайт через HTTPS-прокси Tuna Desktop: кошелёк должен
  скачать манифест и иконку с публичного адреса. При первом переходе Tuna
  показывает предупреждение — нажмите «Посетить».
- `@tonconnect/ui` подключён как клиентская зависимость; SDK загружается
  динамически после монтирования страницы.

## 3. Локальный запуск

### 3.1. Всё в Docker + dev

```bash
cp .env.example .env
pnpm install
docker compose up -d
pnpm db:migrate      # 0000–0084
pnpm db:seed
pnpm dev             # Vite 5173
```

- `compose.yaml` + `compose.dev.yml`: Postgres `127.0.0.1:5432`, Traefik
  `127.0.0.1:80/443`, dbgate `127.0.0.1:3000`, Umami `127.0.0.1:3001`.
- Traefik: `hedgehog-inc.localhost` → 5173, preview → 5174.
- Для preview на 5174: `pnpm preview -- --port 5174` (по умолчанию preview 4173).
- `pnpm dev:all` = compose up + dev.

### 3.2. Только БД

```bash
docker compose up -d db
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Seed вызывается и хуком при старте/на `/api/books*`; `db:seed` — если нужно
вручную.

### 3.3. Порты

| Что                        | Порт |
| -------------------------- | ---- |
| Vite dev                   | 5173 |
| Vite preview / Playwright  | 4173 |
| Traefik preview            | 5174 |
| App production (в compose) | 3000 |
| PostgreSQL                 | 5432 |
| dbgate (dev)               | 3000 |
| Umami (dev)                | 3001 |
| serveo webhook             | 5180 |

## 4. База данных

### 4.1. Источник схемы

- 85 миграций `0000–0084`; `0005` — no-op.
- Изменить `schema.ts` → `pnpm db:generate` → проверить SQL → `pnpm db:migrate`.
  Не редактировать применённые миграции.
- `pnpm db:push` — dev-shortcut, может удалять колонки.
- `db:generate` должен быть no-op на актуальной схеме; CI проверяет
  `git diff --exit-code -- drizzle`.

### 4.2. Команды

| Команда            | Что делает                            |
| ------------------ | ------------------------------------- |
| `pnpm db:generate` | SQL + snapshot из diff                |
| `pnpm db:migrate`  | Применяет 0000–0084                   |
| `pnpm db:seed`     | Seed 2/4/10/4                         |
| `pnpm db:studio`   | Drizzle Studio                        |
| `pnpm db:push`     | Dev-shortcut                          |
| `pnpm auth:schema` | Перегенерация auth.schema (guard env) |

### 4.3. Сброс/бэкап

```bash
docker exec <db> pg_dump -U root -d local -Fc -f /tmp/hedgehog.dump
docker compose down -v
docker compose up -d db
pnpm db:migrate
pnpm db:seed
```

Не запускать `db:migrate` поверх БД, созданной старым `db:push` без истории.

### 4.4. Роли и первый админ

```bash
pnpm admin:grant user@example.com   # role=admin
```

- Роли: `user`, `admin`, `author`.
- `admin` — полный доступ; `author` — контент/аналитика/сайт/подписки, но не
  управление ролями/автором; `include_in_stats=false` у автора.
- В dev кнопка «Сделать меня админом» на `/admin`.
- `/admin/users` позволяет назначать роли/автора (только full admin) и
  управлять подписками.

### 4.5. Донаты

`scripts/backfill-donation-ledger.ts` — заполнение ledger историческими
донатами; запускать после проверки данных.
`scripts/backfill-activity-days.ts` — идемпотентно добавляет исторические дни
активности в `user_visit_days` (регистрация, сессии, прослушивания, лайки,
закладки, донаты, трансляции, чтение уведомлений, настройки, push); дни до
регистрации аккаунта игнорируются. Запуск:
`DATABASE_URL=… node --import tsx scripts/backfill-activity-days.ts`.

## 5. Сборка и preview

```bash
pnpm build       # vite build; типы не проверяет
pnpm check       # svelte-check
node server.js   # PORT 3000
pnpm preview     # 4173
```

Production: `NODE_ENV=production`, `PORT`, `HOST`, `BETTER_AUTH_ALLOWED_HOSTS`;
`ORIGIN` при двух доменах не задавать.

## 6. Production Docker

```bash
docker build -t hedgehog-x:prod .
docker compose -f compose.yaml -f compose.prod.yml up -d --build
```

- Multi-stage, runtime-only deps, `USER node`, healthcheck `/health`.
- Entrypoint: `scripts/migrate.mjs` (если `SKIP_MIGRATIONS!=true`), затем
  `node server.js`; повторный запуск идемпотентен.
- `BODY_SIZE_LIMIT=550M`; hooks: 520 МиБ body + 30 POST/мин на admin/API admin.
- Traefik LE, оба домена; edge rate limit только `/api/analytics/listen`
  (`average=1`, `burst=30`).
- `stop_grace_period=35s` > `SHUTDOWN_TIMEOUT=30`; postgres pool закрывается
  по `sveltekit:shutdown`.
- Media proxy/кэш: при необходимости volume для `MEDIA_CACHE_DIR`.

Проверка: `/health`, `/api/books`, `/api/user/sync` 401, вход на обоих
доменах, R2-загрузка, `/api/metrics`, перезапуск.

### 6.1. Dev deployment

- Сайт: `https://dev.hedgehog-inc.one`; GitHub Actions `Deploy dev` на push в
  `dev`.
- Сервер: `/home/deployer/hedgehog-x-dev`; отдельные app/db/volume; старый
  `hedgehog-deploy` не изменяется по контейнерам и томам.
- App подключён к `hedgehog-deploy_default` с алиасом
  `hedgehog-frontend-svelte-dev`; nginx старого стека уже проксирует dev-домен
  на этот алиас.
- `deploy/nginx/nginx.conf` — legacy-копия этого ручного edge-конфига: не
  разворачивается CI и не применяется к новому prod (прод — `deploy/paas` +
  Traefik). Мёртвые `/api/v2/` и `/back-api/` на несуществующий
  `hedgehog-backend*:8081` удалены: `hedgehog-x` — единое приложение на `:3000`,
  которое само отдаёт `/api/*`. Для RU-files зеркал `proxy_ssl_verify on`.
- В dev-блоке nginx увеличены `proxy_buffer_size`, `proxy_buffers`,
  `proxy_busy_buffers_size` и передаётся `X-Forwarded-Proto: https`
  (иначе better-auth строит OAuth redirect на `http://`). Бэкапы конфига —
  `/home/deployer/nginx.conf.bak-*`.
- CI workflows `.github/workflows/deploy-dev.yml`, `deploy-test.yml`, `deploy-prod.yml` собирают образ в GHCR и опционально вызывают `DOKPLOY_WEBHOOK_DEV`/`DOKPLOY_WEBHOOK_TEST`/`DOKPLOY_WEBHOOK_PROD` (без SSH).
- Для Dokploy / Coolify используется параметризованный стек `deploy/paas/compose.yaml` (см. [OPEN_TESTING_CHECKLIST.md](OPEN_TESTING_CHECKLIST.md)), а для старого Nuxt+Go сайта на период миграции — `deploy/legacy/compose.yaml`.
- OAuth/R2 на dev не настроены: публичные страницы работают, вход и загрузки
  требуют добавить `TELEGRAM_OIDC_*`/`DISCORD_*`/`R2_*` в серверный `.env`.

## 7. Тесты

```bash
pnpm test:unit
pnpm test:coverage
BETTER_AUTH_SECRET='test-secret-at-least-32-characters-long-key' \
BETTER_AUTH_ALLOWED_HOSTS='localhost,localhost:4173' \
BETTER_AUTH_FALLBACK_URL='http://localhost:4173' \
pnpm exec playwright test --workers=1
```

Playwright сам поднимает preview на 4173; без секрета webServer падает.
`pnpm test:e2e` сам собирает build и ставит только Chromium (`pretest:e2e`),
аргументы после `--` тоже работают. Интеграционный `delete-account` пишет в БД
только на localhost / `test-db` (compose.test.yml) или при `E2E_ALLOW_DB_WRITES=1`
(`TEST_DATABASE_URL` приоритетнее `DATABASE_URL`).
Docker: `pnpm test:docker`. CI — `.github/workflows/ci.yml` (pull_request/push в
dev/test/main + workflow_dispatch; quality.yml также gate для deploy-воркфлоу).

Admin e2e (`e2e/admin-a11y.e2e.ts`, `e2e/admin-mobile.e2e.ts`) используют
реальную серверную admin-сессию из локальной/тестовой БД (`DATABASE_URL` или
`TEST_DATABASE_URL`, `BETTER_AUTH_SECRET`). Без них, без активной admin-сессии,
для не-localhost/test-db БД или при `NODE_ENV=production` тесты корректно
пропускаются. Только GET-навигация, без мутаций. Мобильный smoke — 390px
Chromium (основной проект) и опционально WebKit отдельным конфигом
(CI ставит только Chromium):

```bash
pnpm exec playwright install webkit
pnpm exec playwright test --config playwright.webkit.config.ts
```

### 7.1. Фоновый worker (durable-очереди)

`POST /api/cron/worker` (заголовок `Authorization: Bearer $CRON_SECRET`; также
доступен admin/author-сессии) выполняет один тик фоновых задач:

- drain `telegram_deliveries` с атомарным claim (`FOR UPDATE SKIP LOCKED`,
  `status=sending`, `lease_owner`, `lease_expires_at` 2 мин) и глобальным
  429-backoff по `retry_after`;
- drain durable-очереди удаления Telegram-сообщений `telegram_message_deletions`;
- claim/возобновление `drive_import_jobs` (lease 2 мин, heartbeat 30с; после
  падения процесса просроченный `running` переиспользуется, `downloading/saving`
  пункты возвращаются в `pending`, `done` сохраняются);
- возобновление Telegram-импорта стикеров с истёкшим DB-lease
  (`broadcast_sticker_packs.import_lease_*`);
- авто-напоминания об истечении подписки Premium (`notifySubscriptionExpiry`):
  за 3 дня до `manual_expires_at` и после истечения (окно догона 7 дней),
  `payment`-уведомления с dedupe `subscription-expiry:<before|after>:<expiresAt ms>`,
  уважают `user_preferences.subscription_expiry_notifications` (default true).

Запускать обязательно: без тика pending-доставки после рестарта, прерванные
Drive-джобы и импорт стикеров не продолжатся. Варианты:

```bash
# постоянный опрос (рекомендуется): тик каждые 5 с, WORKER_INTERVAL_MS меняет период
WORKER_URL=https://app.example CRON_SECRET='...' node scripts/worker.mjs

# разовый запуск для system cron / CI / Kubernetes CronJob
WORKER_URL=http://127.0.0.1:3000 CRON_SECRET='...' node scripts/worker.mjs --once

# внешний cron (пример: раз в минуту)
*/1 * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://app.example/api/cron/worker
```

Тик идемпотентен и безопасен для нескольких app-инстансов и воркеров
одновременно: все захваты — atomic claim/lease в PostgreSQL, а enqueue лишь
делает лучший-effort kick в своём процессе (на него нельзя полагаться после
рестарта). При 429 Telegram строка возвращается в `pending` с `next_attempt_at`,
остальные pending-строки глобально откладываются до того же `until`; 400/403 —
terminal `failed`, прочие ошибки — до 5 попыток с экспоненциальным backoff.
При занятом Telegram-фото lease 2 мин, импорт стикеров/Drive продлевают lease
heartbeat-ом каждые 30 с. `CRON_SECRET` обязателен для внешнего вызова; без него
endpoint отвечает 403. Локально worker не нужен для мгновенной доставки при
работающем процессе (enqueue делает kick), но нужен для ретраев и восстановления
после рестарта.

Кратковременное состояние, ставшее durable (миграция `0081`): `ton_proof_nonces`
(nonce TON-доказательства, one-time DELETE; переживает рестарт и общий для
инстансов) и `presence_entries` (heartbeat/TTL 30с; чтение `/api/presence` и
админки видит все инстансы). `pnpm test:db`-совместимые проверки очередей:
`src/lib/server/telegram-queue.db.ts`, `drive-import.db.ts`,
`sticker-imports.db.ts`, `presence.db.ts`, `ton-proof-nonce.db.ts` — запускаются с
`DATABASE_URL` (например, `node --import tsx --test src/lib/server/*.db.ts`).

## 8. Наблюдаемость

- `createLogger`; prod browser warn, server info; `LOG_FORMAT=json`.
- `/health` — PostgreSQL; `/api/metrics` — Prometheus (admin/Bearer).
- `handleError` + `recordAppError` (`app_error_logs`, `POST /api/client-errors`, просмотр и разбор в `/admin/errors`) + счётчики Prometheus.
- Broadcast caches: active/listener/subscription — in-memory TTL (1–10 с).
- `/admin/analytics` — прослушивания/доходы; `/admin/users/integrations` —
  Telegram/Discord статус.

## 9. Диагностика

| Симптом                             | Причина/решение                                           |
| ----------------------------------- | --------------------------------------------------------- |
| `BETTER_AUTH_SECRET is required...` | Секрет не задан/<32                                       |
| `DATABASE_URL is not set`           | drizzle/скрипт без env                                    |
| `relation ... does not exist`       | Не применены миграции                                     |
| `column ... does not exist`         | Схема старше миграций                                     |
| `db:generate` создаёт миграцию      | Snapshot/schema разошлись                                 |
| 403 «Нужна активная подписка»       | Трансляция/чат без подписки; выдать дни                   |
| 403 «Аккаунт заблокирован»          | `subscriptions.blocked_at`; снять block                   |
| `/subscription` не обновляет статус | Проверить Telegram/Discord env; cooldown 20 с             |
| Webhook не приходит                 | Нет HTTPS/секрета; `/admin/users/integrations`            |
| Ошибка Discord-роли                 | Бот/роль/guild ID; OAuth scope                            |
| 413 при загрузке                    | BODY_SIZE_LIMIT/520 МиБ; image 15/audio 500/video 100     |
| 429                                 | Admin 30/мин, sync 120/мин, analytics 60/мин, chat 5/10 с |
| R2 upload 500                       | Креды/бакет; prod без R2 запрещён                         |
| `/api/media` 302                    | mediaProxyEnabled=false; direct URL                       |
| Аудио не играет                     | URL/зеркало/OPFS/квота/CORS                               |
| Скачивание зависает                 | OPFS/место (резерв 50 МБ)/CORS                            |
| PWA старое                          | Очистить CacheStorage/обновить SW                         |
| e2e webServer exit 1                | Нет секрета/allowed hosts                                 |
| Traefik не стартует                 | Нет certs/неверные имена                                  |
| Node engine error                   | Нужен Node 26                                             |

## 10. Бэкапы

- Postgres: `pgdata`, `pg_dump`; перед миграциями.
- R2: lifecycle/versioning на стороне Cloudflare; удаление — только админка.
- Dexie/OPFS не бэкапятся сервером; потеря браузера = потеря локального.

## 11. Security-checklist

- [ ] Secret ≥32, уникален.
- [ ] Allowed hosts только реальные.
- [ ] Cookie domain для двух доменов.
- [ ] R2 настроен; публичный URL HTTPS.
- [ ] Subscription env: Telegram chat/webhook secret, Discord guild/roles.
- [ ] `METRICS_TOKEN` если метрики снаружи.
- [ ] Первый admin/author назначен.
- [ ] Понимать: CSP script nonce (style `unsafe-inline`), CSRF через Origin/Sec-Fetch-Site, rate limit in-memory,
      edge-лимит только analytics.
- [ ] Бэкапы Postgres и lifecycle R2.
