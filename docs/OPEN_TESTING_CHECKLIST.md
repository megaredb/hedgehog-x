# OPEN_TESTING_CHECKLIST.md — чеклист открытого тестирования и деплоя

Документ фиксирует конфигурацию сред **dev / test / prod** (Main + RU-зеркала + файловые домены), сосуществование со старым стеком Nuxt + Go, сценарии проверки перед публичным тестом и безопасную очистку веток GitHub.

---

## 1. Матрица сред, доменов, R2 и изоляции cookie

Во всех серверных средах cookie выставляется на родительский домен (`BETTER_AUTH_COOKIE_DOMAIN=.hedgehog-inc.one`), поэтому **вход и серверные UI-настройки работают бесшовно между основной и RU-версией** одной среды, а уникальный `BETTER_AUTH_COOKIE_PREFIX` изолирует dev/test/prod друг от друга.

| Среда                    | Основной (`APP_HOST`)    | RU-зеркало (`APP_HOST_RU`)  | R2 Bucket               | Primary files (`PRIMARY_FILES_HOST`) | RU-прокси файлов (`RU_FILES_HOST`) | `BETTER_AUTH_COOKIE_PREFIX` | `DISALLOW_INDEXING` |
| ------------------------ | ------------------------ | --------------------------- | ----------------------- | ------------------------------------ | ---------------------------------- | --------------------------- | ------------------- |
| **dev**                  | `dev.hedgehog-inc.one`   | `ru-dev.hedgehog-inc.one`   | `dev-hedgehog-files`    | `dev-files.hedgehog-inc.one`         | `ru-dev-files.hedgehog-inc.one`    | `hedgehog-dev`              | `true`              |
| **test** (открытый тест) | `test.hedgehog-inc.one`  | `ru-test.hedgehog-inc.one`  | `test-hedgehog-files`   | `test-files.hedgehog-inc.one`        | `ru-test-files.hedgehog-inc.one`   | `hedgehog-test`             | `true`              |
| **prod**                 | `hedgehog-inc.one`       | `ru.hedgehog-inc.one`       | `hedgehog-files`        | `files.hedgehog-inc.one`             | `ru-files.hedgehog-inc.one`        | `hedgehog`                  | `false`             |
| **local** (dev/preview)  | `hedgehog-inc.localhost` | `ru.hedgehog-inc.localhost` | `static/uploads` или R2 | (или dev R2)                         | —                                  | `hedgehog-local`            | `false`             |

> **Примечание по TLS:** на одноуровневых поддоменах вида `ru-dev.hedgehog-inc.one`, `ru-test.hedgehog-inc.one`, `ru-dev-files.hedgehog-inc.one`, `ru-test-files.hedgehog-inc.one` достаточно одного wildcard-сертификата `*.hedgehog-inc.one`.

---

## 2. Настройка Dokploy / Coolify (без SSH)

Для каждой среды (`dev`, `test`, `prod`) создаётся отдельный Compose-проект:

1. **Compose Path:** `deploy/paas/compose.yaml`, шаблон окружения:
   - `dev` → `deploy/paas/.env.dev.example` (ветка `dev`, образ `ghcr.io/megaredb/hedgehog-x:dev-latest`)
   - `test` → `deploy/paas/.env.test.example` (ветка `test`, образ `ghcr.io/megaredb/hedgehog-x:test-latest`)
   - `prod` → `deploy/paas/.env.prod.example` (ветка `main`, образ `ghcr.io/megaredb/hedgehog-x:prod-latest`)
2. **Маршрутизация доменов в PaaS:**
   - `${APP_HOST}` и `${APP_HOST_RU}` → сервис `app`, порт `3000` (HTTPS / Let's Encrypt).
   - `${RU_FILES_HOST}` → сервис `files-proxy`, порт `8080` (HTTPS / Let's Encrypt; Nginx SNI-прокси на `${PRIMARY_FILES_HOST}`, healthcheck `/_health`).
   - `${PRIMARY_FILES_HOST}` остаётся Custom Domain у соответствующего бакета в Cloudflare R2 (CORS: разрешены `GET`/`HEAD` с `${APP_HOST}` и `${APP_HOST_RU}`).
3. **Заголовки и `ORIGIN`:**
   - Для multi-domain работы оставляйте `ORIGIN` **пустым/незаданным** — `compose.yaml` задаёт `PROTOCOL_HEADER=x-forwarded-proto`, `HOST_HEADER=x-forwarded-host`, `ADDRESS_HEADER=x-forwarded-for`, `XFF_DEPTH=1`.
   - `BETTER_AUTH_ALLOWED_HOSTS` обязан перечислять оба хоста пары (`<host>,<ru-host>`), а `BETTER_AUTH_FALLBACK_URL` — `https://<host>`.
4. **CI/CD (GHCR + optional Webhook):**
   - Workflows `.github/workflows/deploy-dev.yml`, `deploy-test.yml`, `deploy-prod.yml` публикуют Docker-образ в GHCR при push в `dev` / `test` / `main` (без SSH).
   - При необходимости автодеплоя задайте `DOKPLOY_WEBHOOK_DEV` / `DOKPLOY_WEBHOOK_TEST` / `DOKPLOY_WEBHOOK_PROD` в GitHub Secrets или Variables — workflow выполнит HTTP `POST` по окончании сборки.
5. **Внешние OAuth / Webhook URL (обязательно для обоих доменов пары):**
   - Telegram `@BotFather` → Bot Settings → Web Login (OIDC): разрешить `https://${APP_HOST}` и `https://${APP_HOST_RU}`, redirect `https://<host>/api/auth/callback/telegram-oidc`.
   - Discord Developer Portal → OAuth2 → Redirects: `https://${APP_HOST}/api/auth/callback/discord` и `https://${APP_HOST_RU}/api/auth/callback/discord`.
   - Telegram Subscription Webhook (`POST /api/telegram/webhook`): зарегистрировать на публичном HTTPS основном домене с заголовком `X-Telegram-Bot-Api-Secret-Token=${TELEGRAM_WEBHOOK_SECRET}`.

---

## 3. Сосуществование со старым сайтом (`deploy/legacy/`)

На время открытого тестирования и миграции старый сайт (`megaredb/hedgehog-frontend` Nuxt + `megaredb/hedgehog-backend` Go + PostgreSQL 17) переносится на отдельный поддомен (например, `old.hedgehog-inc.one`):

1. Разверните `deploy/legacy/compose.yaml` как отдельный проект в Dokploy/Coolify по шаблону `deploy/legacy/.env.example`.
2. Привяжите `LEGACY_HOST=old.hedgehog-inc.one` к сервису `edge`, порт `8080`.
3. `deploy/legacy/nginx.conf.template` принудительно выставляет `X-Robots-Tag: noindex, nofollow`, чтобы поисковики не индексировали архивный сайт.
4. При заходе пользователя на новый `hedgehog-x` клиентский `runLegacyBrowserCleanup()` (вызывается один раз из `+layout.svelte`, флаг `hedgehog:legacy-browser-cleaned-v1`) безопасно очищает остатки Nuxt-приложения в браузере (старые ключи, IndexedDB `AudioFiles`, чужие Service Worker'ы), не затрагивая данные `HedgehogDB`.

---

## 4. Синхронизация между Main и RU-зеркалом

- **Синхронизируются автоматически (сервер + parent-domain cookie):**
  - Сессия better-auth (`BETTER_AUTH_COOKIE_DOMAIN=.hedgehog-inc.one`), привязанные аккаунты (Telegram / Discord) и подписка.
  - Прогресс прослушивания, закладки (UUID сохраняется без конфликтов), лайки глав/томов, история прослушиваний и прогресс трансляций.
  - Персональные настройки воспроизведения и интерфейса (`user_preferences`: тема, свёрнутость сайдбара, шаг перемотки, скорость, автопереход, wake lock, уменьшение анимаций, громкость) + parent-domain cookie `hedgehog_theme` / `sidebar_collapsed` для SSR без мигания.
  - В `/settings` доступна карточка быстрого переключения между основным доменом и RU-зеркалом (перед редиректом выполняется `flush` очередей синхронизации).
- **Изолированы браузером по домену (origin-bound):**
  - **OPFS** (скачанные для офлайна аудиофайлы) и **Cache Storage** (офлайн-страницы PWA и медиа-кэш) браузер всегда хранит отдельно для каждого origin. Пользователь уведомляется об этом в `/settings` и `/downloads`.

---

## 5. Предстартовая и пост-деплой проверка

### До выкладки

- [ ] `pnpm check` (`0 errors, 0 warnings`), `pnpm lint`, `pnpm test:unit`, `pnpm build` (без предупреждений `state_referenced_locally` и без генерации `build/client/registerSW.js`).
- [ ] Миграции БД актуальны (`drizzle/0000`–`0054`), повторный `pnpm db:generate` ничего не создаёт.
- [ ] Настроен `BETTER_AUTH_SECRET` (≥32 символов), уникальный на среду.

### После старта контейнеров `test` / `prod`

- [ ] Назначен первый администратор: `pnpm admin:grant <email>` (или через `/admin` после входа).
- [ ] `GET /health` возвращает `200`.
- [ ] `GET /robots.txt` и заголовки ответа:
  - на `dev` / `test`: `Disallow: /` и заголовок `X-Robots-Tag: noindex, nofollow`;
  - на `prod`: разрешена индексация публичных страниц (`Disallow: /admin`, `/api/`, `/auth` и т.д.), без `noindex`.
- [ ] Работают загрузка медиа в R2 и отдача через `PRIMARY_FILES_HOST` и `RU_FILES_HOST/_health`.
- [ ] Вход через Telegram/Discord и переключение на RU-зеркало сохраняют сессию, тему, состояние сайдбара и настройки плеера.
- [ ] Проверена трансляция: модерация сообщений (удаление с автообновлением у слушателей, массовая очистка сообщений пользователя, мут 5м / 15м / до конца эфира, slow-mode, закрепление/открепление), раскрытие прикреплённых иллюстраций (с уважением спойлера) и OG-превью изображений в лайтбоксе.
- [ ] Открывается `/admin/errors`, `/admin/users` (поиск, фильтры, пагинация по 25), `/admin/content` (сортировка и пагинация при >100 главах/иллюстрациях по 50).
- [ ] Проверено поведение PWA: установка манифеста, прогрев `/settings`, офлайн-режим.

---

## 6. Очистка веток GitHub (`origin`) — только вручную после проверки

На текущем этапе удалённые ветки намеренно **не удалялись**. Аудит `origin` (128 веток) разделил их на 4 категории:

### 6.1. Оставить обязательно (3 ветки)

`main`, `dev`, `test`

### 6.2. Средовая ветка (оставить или удалить после полной миграции на `deploy/paas/`, 1 ветка)

`test-env`

### 6.3. Неслитые / архивные / рабочие ветки (проверить вручную, 9 веток)

- `feat/stage-1-ux-review` (активная UX-ветка без PR merge в `dev`)
- `agent/bookmark-end-time-8dd035bfa424`
- `backup/pwa-fixes`
- `boosty`
- `evidence-bookmark-end-time-8dd035bfa424`
- `feature/telegram-widgets`
- `pr-assets-8`
- `test-entitlement-db`
- `test-sync-owner`

Пример ручного удаления конкретной ветки после проверки, что в ней нет нужных коммитов (`git log origin/dev..origin/<branch>`):

```bash
git push origin --delete <branch-name>
```

### 6.4. Слитые PR-ветки (115 веток — безопасно удалить)

Все 115 веток уже влиты через merged PR в GitHub (проверено по `gh pr list --state merged`, за вычетом `main`, `dev`, `test`):

```bash
# Предварительный просмотр (dry-run): покажет ровно 115 веток к удалению
comm -12 \
  <(gh api --paginate 'repos/megaredb/hedgehog-x/branches?per_page=100' --jq '.[].name' | sort -u) \
  <(gh pr list --repo megaredb/hedgehog-x --state merged --limit 200 --json headRefName --jq '.[].headRefName' | sort -u) \
  | grep -vxF -e main -e dev -e test

# Массовое удаление слитых PR-веток (при наличии прав push на origin)
comm -12 \
  <(gh api --paginate 'repos/megaredb/hedgehog-x/branches?per_page=100' --jq '.[].name' | sort -u) \
  <(gh pr list --repo megaredb/hedgehog-x --state merged --limit 200 --json headRefName --jq '.[].headRefName' | sort -u) \
  | grep -vxF -e main -e dev -e test \
  | xargs -r -n 1 git push origin --delete
```

<details>
<summary>Список всех 115 слитых PR-веток на удаление</summary>

`auth`, `chore/backlog-batch`, `chore/backlog-final`, `docs/admin-autosave-note`, `docs/media-variants`, `docs/rewrite-from-code`, `dsh-d6a6b302-2f83`, `feat/admin-content-showcase`, `feat/admin-media`, `feat/admin-media-community`, `feat/admin-mirrors`, `feat/community-card-dnd`, `feat/community-support-refresh`, `feat/force-offline-mode`, `feat/mobile-player-ux`, `feat/mobile-ux-bulk-ill`, `feat/offline-warm-pwa-only`, `feat/offline-warm-switch`, `feat/pwa-offline-v2`, `feat/session-r2-broadcasts`, `feat/test-deployment`, `fix/admin-autosave-order`, `fix/admin-ia-clean`, `fix/admin-media-details`, `fix/admin-media-form-reset`, `fix/admin-media-section-state`, `fix/admin-scroll-strip`, `fix/audit-cleanup`, `fix/bfcache-video-resume`, `fix/bookmark-broadcast`, `fix/broadcast-visibility`, `fix/chat-types`, `fix/csp-nonce`, `fix/dev-disk-cleanup`, `fix/dev-dynamic-origin`, `fix/dev-media-proxy`, `fix/drawer-fit`, `fix/drawer-no-scroll`, `fix/force-offline-assets`, `fix/force-offline-cached-pages`, `fix/force-offline-direct-cache`, `fix/force-offline-ready`, `fix/force-offline-settings-cache`, `fix/force-offline-settings-fallback`, `fix/hardening`, `fix/header-inner-scroll`, `fix/home-player-polish`, `fix/illustration-drag`, `fix/illustration-drag-source`, `fix/landscape-drawer`, `fix/landscape-speed-panel`, `fix/low-priority-batch`, `fix/media-direct-fallback`, `fix/media-proxy-toggle`, `fix/media-toggle`, `fix/play-chapter`, `fix/player-border`, `fix/pr6-review`, `fix/pwa-offline-loop`, `fix/quick-fixes`, `fix/review-pass-2`, `fix/security-cleanup`, `fix/settings-cache`, `fix/showcase-background-jump`, `fix/showcase-freeze-frame`, `fix/showcase-preload`, `fix/showcase-ready-poll`, `fix/sidebar-layout-animation`, `fix/ssh-known-hosts`, `fix/sync-500-backoff`, `fix/sync-steps`, `fix/telegram-oidc-string-id`, `fix/ton-proof`, `fix/undo-badge-z`, `fix/undo-in-drawer`, `fix/upload-mime`, `fix/ux-a11y`, `fix/video-autoplay-action`, `fix/video-autoplay-load`, `fix/video-error-retry`, `fix/video-replay-settled`, `infra/nginx-config`, `infra/test-hosts`, `perf/conditional-player`, `perf/hero-srcset`, `perf/home-preloads`, `perf/lazy-player`, `perf/no-autoplay`, `perf/offline-auth-context`, `perf/offline-manifest-dedupe`, `perf/polling`, `perf/variant-limits`, `refactor/access-gate`, `refactor/bookmarks-panel`, `refactor/broadcast-chat`, `refactor/broadcast-host-audience`, `refactor/broadcast-modules`, `refactor/broadcast-page-controller`, `refactor/broadcast-state`, `refactor/chat-composer`, `refactor/chat-list`, `refactor/chat-view`, `refactor/collapsed-mentions`, `refactor/composer-attachments`, `refactor/donations`, `refactor/illustration-picker`, `refactor/info-panel`, `refactor/message-row`, `refactor/mobile-tabs`, `refactor/stage`, `refactor/sync-helpers`, `refactor/sync-hydrate`, `refactor/sync-orchestration`, `refactor/tab-bars`, `revert/home-preloads`.

</details>
