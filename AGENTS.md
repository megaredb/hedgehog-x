# AGENTS.md — инструкции для ИИ-агента

Это входная точка для любого агента в репозитории `hedgehog-x`.
Документ описывает **правила и алгоритмы**, а не историю. Карта —
[docs/PROJECT_MAP.md](docs/PROJECT_MAP.md), архитектура —
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), домен —
[docs/DOMAIN.md](docs/DOMAIN.md), запуск — [docs/OPERATIONS.md](docs/OPERATIONS.md),
тесты — [docs/TESTING.md](docs/TESTING.md).

## 0. Проект

`hedgehog-x` — русскоязычное PWA для аудиокниг HEDGEHOG.INC: каталог, версии
озвучки, плеер, офлайн, live/replay трансляции с чатом, Boosty-подписка через
Telegram/Discord, редактируемый сайт и SSR-админка.

Стек: SvelteKit 2 + Svelte 5 (runes), adapter-node, PostgreSQL 18 + Drizzle,
Dexie/OPFS, better-auth, Cloudflare R2, Tailwind v4 + shadcn-svelte,
vite-plugin-pwa (injectManifest).

Offline-first: сервер — истина, но контент книги и личные данные читаются из
Dexie; аудио — OPFS. Главная, каталог, книга, том, сайт, подписка, трансляции
и админка — SSR.

## 1. Первые шаги

1. Прочитайте этот файл целиком.
2. [docs/PROJECT_MAP.md](docs/PROJECT_MAP.md) §1–7 — масштаб/маршруты/API.
3. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) §0–6 — потоки.
4. Перед БД — [docs/OPERATIONS.md](docs/OPERATIONS.md) §4.
5. Перед тестами — [docs/TESTING.md](docs/TESTING.md).

Если код и документ расходятся — прав код; обновите документ в той же правке.
Не создавайте историю изменений и списки «было/стало».

## 2. Нельзя ломать

1. **Hydrate/purge.** `hydrate(..., 'all')` с пустым/неполным ответом не стирает
   данные; `allowEmptyPurge` — только после auth/owner/queue.
2. **Гость и `/api/user/sync`.** Гость → 401; клиент не гидрирует пустой ответ;
   без `userId` — не гидрирует.
3. **Owner.** `meta.syncOwner` и `SyncItem.ownerUserId`; flush только текущего
   владельца; logout/expiry/switch очищают данные/очередь/owner.
4. **Пользователь — `locals.user`.** Не доверять `userId` из тела/query.
5. **SSR.** Не удалять `+page.server.ts` и 404 для книги/тома; не переносить
   книги/тома/каталог/главную/сайт/подписку/трансляции полностью в Dexie.
6. **Публикация.** `chapters.published` default false; публичные API/SSR
   отдают только true. Не показывайте неопубликованные главы без admin.
   `volumes.published` default true в схеме, но новый том из админки — `false`;
   неопубликованные тома скрыты из публичных API/SSR/каталога/sitemap/офлайн-манифеста,
   прямой URL тома — 404 не-админу.
7. **Миграции.** `schema.ts` → `pnpm db:generate` → проверка SQL →
   `pnpm db:migrate` (0000–0084). Не редактировать применённые; `0005` no-op;
   `db:push` — только dev.
8. **R2.** Удалять заменяемые объекты через `deleteFromStorage` (content,
   broadcasts); в prod без R2 загрузки запрещены; не включать local fallback.
9. **Токен.** `session.token` не хранить в localStorage.
10. **Роли.** `user|admin|author`; `requireAdmin` и `requireFullAdmin` = admin/author.
    На проекте один author, его права полностью совпадают с admin: контент, сайт,
    пользователи, подписки, финансы, блокировки, рассылки, роли/автор, R2 и метрики.
    Не вводить ограничений только для admin; последнего администратора снять нельзя;
    статистика author по-прежнему исключается из админ-аналитики.
11. **Подписка.** Не гейтить книги; она нужна для трансляций/чата/сообщества.
    `hasBroadcastAccess` = admin/author, active subscription или
    `featureSettings.broadcastViewAll`. Не отключать проверку `blocked`/сессий.
12. **Трансляции.** `chapters.published` при старте; replay только при
    `saveRecording && publishedAt`; чат — live/replay с `chatEnabled`,
    для scheduled — за 1 час до старта,
    500 символов, 5/10 с, allowlist ссылок.
13. **Sync actions.** Новое действие — producer + consumer + owner + тест.
14. **Валидация/лимиты.** Новые API: auth, размеры, корректные 4xx/5xx; батчи —
    лимит и транзакция; не добавлять unbounded-выборки.
15. **Секреты.** Не коммитить `.env`, R2/OAuth/Telegram secrets.
16. **UI.** Русские строки; `strings.ts` где возможно; никаких
    `alert/confirm/prompt` — `ConfirmModal`.
17. **Svelte 5 runes.** Без legacy stores/`$:`; общие runes — `*.svelte.ts`.
18. **SSR/SW-безопасность.** Общие .ts — без `window`/`document` на верхнем
    уровне и без импорта `svelte`.
19. **Защищённые страницы.** Центральный список — `src/lib/shared/lib/protected-routes.ts`:
    `/notifications`, `/profile` (включая `/profile/moments`), `/broadcasts/new`.
    Прямой заход гостя → `/auth?from=...` (серверный guard; для `/profile` — client fallback по тому же списку после гидратации).
    SPA-переход с публичной страницы → `beforeNavigate` отменяет переход, открывает
    модалку входа поверх текущей страницы и сохраняет `redirectTo` для возврата.
    `/history` доступна гостю (локальная история; logout её очищает).
    `/subscription`, `/settings` и `/downloads` доступны гостям. Logout уводит с защищённого URL и чистит auth-кэш; SW
    пробрасывает auth-redirect, а не отдаёт offline-shell. Админ-страницы
    `/admin/**` и `/api/admin/**` для гостя и обычного пользователя отвечают
    404 (не 401/403/redirect); admin-gated сервисы без admin-сессии/токена — тоже 404.
20. **Поддержка/кошельки.** Блок TON-кошелька скрыт, если нет Telegram и
    криптокошельков. Walt — `https://t.me/walt/start?startapp=send` без адреса.
    Привязка кошелька — только после ton_proof (nonce, domain, timestamp, подпись; ключ из TonCenter).
    Пустые подписи карт не заменять fallback-текстом; у карт/кошельков 3 цвета.
21. **Статистика.** Лайки и часы в UI — `formatStatNumber` до 1 знака (`ru-RU`).

## 3. Команды

| Команда                    | Что делает                   | Когда                             |
| -------------------------- | ---------------------------- | --------------------------------- |
| `pnpm dev`                 | Vite dev 5173                | UI                                |
| `pnpm build`               | Сборка (типы не проверяет)   | Перед PR                          |
| `pnpm preview`             | Preview 4173                 | SSR/бандл                         |
| `pnpm check`               | sync + svelte-check          | Перед PR                          |
| `pnpm lint`                | prettier + eslint            | Перед PR                          |
| `pnpm test:unit`           | 722 unit                     | Логика                            |
| `pnpm test:db`             | 1 DB integration             | С `DATABASE_URL` и миграциями     |
| `pnpm test:coverage`       | Unit + coverage              | По необходимости                  |
| `pnpm test:e2e`            | Playwright                   | UI/потоки                         |
| `pnpm test:docker`         | E2E Docker                   | CI/по необходимости               |
| `pnpm db:generate`         | Миграция из diff             | После schema                      |
| `pnpm db:migrate`          | 0000–0084                    | После generate                    |
| `pnpm db:seed`             | Seed                         | Локально                          |
| `pnpm admin:grant <email>` | admin                        | Production                        |
| `pnpm icons:generate`      | пересборка PWA/Apple/favicon | после замены app-store иконок     |
| `pnpm auth:schema`         | auth-схема                   | С `ALLOW_AUTH_SCHEMA_OVERWRITE=1` |

Минимум: unit, check, lint; для UI — build + ручная проверка. `build` не
заменяет `check`.

## 4. Устройство

```text
Браузер: UI → Dexie → syncQueue → /api/user/sync
          audioStore ↔ htmlAudio (OPFS/cache/URL), broadcast progress отдельно
Сервер: hooks → SSR/API → Drizzle → PostgreSQL
        broadcasts/subscriptions/site content/R2/media proxy
PWA: SW injectManifest, страницы/медиа из offline-manifest, audio cache
```

- Контент: books → volumes → chapters (published) / illustrations /
  chapter_moments (legacy: chapter_illustrations) / moment_submissions / media_assets.
- Личное: progress/likes/bookmarks, version_id в ключе.
- Broadcasts: состояние, чат, слушатели, просмотры, прогресс.
- Subscriptions: manual/Boosty Telegram/Discord, events, price, donations.
- Site: site_pages/site_settings/translators.
- Auth: better-auth, roles user/admin/author.
- Админка: content/media/moments/broadcasts/site/users/integrations.

## 5. Где что искать

| Нужно          | Файлы                                                                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Страница       | `src/routes/**/+page.svelte`, `+page.server.ts`                                                                                    |
| API            | `src/routes/api/**/+server.ts`, `feedback/+server.ts`                                                                              |
| Схема/миграции | `server/db/schema.ts`, `drizzle/*.sql`                                                                                             |
| Auth/роли      | `server/auth.ts`, `server/admin.ts`, `features/client/session*`                                                                    |
| Синхронизация  | `features/services/*`, `features/offline-db/*`                                                                                     |
| Трансляции     | `server/broadcasts.ts`, `entities/broadcast/domain.ts`, `api/broadcasts/**`, `routes/broadcasts/**`                                |
| Подписки       | `server/subscriptions/*`, `entities/subscription/domain.ts`, `routes/subscription`                                                 |
| Сайт           | `server/site-content.ts`, `site-settings.ts`, `routes/admin/site`                                                                  |
| Плеер          | `features/audio-player/model/audio-store.svelte.ts`, `html-audio`, `widgets/audio-player/ui/provider`, `widgets/audio-player/ui/*` |
| Загрузки/OPFS  | `features/downloads/model/*`, `entities/audio/html-audio.ts`                                                                       |
| PWA            | `service-worker.ts`, `shared/lib/page-cache.ts`, `vite.config.ts`                                                                  |
| R2             | `server/storage/r2.ts`, `server/storage/media-catalog.ts`, `admin/media`, `admin/content`                                          |
| Аналитика      | `analytics/stats.ts`, `listeningTracker`, `api/analytics/listen`, `admin/analytics`                                                |
| Ошибки         | `server/error-logs.ts`, `api/client-errors`, `hooks.client.ts`, `routes/admin/errors`                                              |
| Настройки/Sync | `shared/settings/preferences.ts`, `features/client/ui-cookies.ts`, `features/services/preferencesSync.ts`                          |
| Тесты          | `src/**/*.test.ts`, `e2e/*.e2e.ts`                                                                                                 |

## 6. Код

### Svelte/UI

- Runes; без stores и `$:`. `$derived(expr)`/`$derived.by`.
- `*.svelte.ts` — runes-модули; не импортировать в server/SW.
- UI — `$lib/shared/ui/<name>`; корневого barrel нет; kbd/popover нет.
- Tailwind-токены; hex — брендовые иконки/поддержка; тёмная тема `.dark`.
- Space уже один; не добавлять дубли.

### TS/SSR

- strict, `unknown` вместо `any`; `$lib`/`$lib/server`.
- SSR/SW-safe модули без `window` на верхнем уровне.
- Клиентские данные — Dexie/liveQuery.

### Сервер/БД

- Drizzle; сырой SQL — редко.
- Валидация `boundedText`, `timestampSeconds`, статусы, hex.
- Транзакции для батчей; `isUniqueViolation`.
- Кэш: private no-store для личного; публичное — осознанно.
- Логи `createLogger`.

### Клиент/данные

- Оптимистично в Dexie → очередь → flush.
- Owner в `meta.syncOwner`/`ownerUserId`.
- Пустой `hydrate('all')` без `allowEmptyPurge` запрещён.
- Загрузки: квота/размер/partial.
- OPFS-имена — только через `opfsAudioFileName`.

## 7. Алгоритмы

### 7.1. Поле контента

1. `schema.ts` + index/check.
2. `db:generate` → SQL → `db:migrate`.
3. `admin/content` + форма.
4. `api/books/[bookId]` (select/relations).
5. `mappers.ts` + `Offline*`.
6. Seed/тесты.
7. PROJECT_MAP §8 + DOMAIN.

### 7.2. API

1. `+server.ts`; auth; Origin/CSRF для state-changing.
2. Валидация/лимиты; красные 4xx/5xx; без секретов.
3. Private no-store для личного.
4. Unit + e2e.
5. PROJECT_MAP §4.

### 7.3. Страница

1. `+page.svelte`; `+page.server.ts` для SSR.
2. Dexie — `useDexie`.
3. meta/OG.
4. SSR/404/mobile.
5. nav/PROJECT_MAP.

### 7.4. Синхронизация

1. `SyncItem.action`.
2. Producer: Dexie + queue + owner.
3. Consumer: flush + retry + удаление после успеха.
4. Сервер: `/api/user/sync` (валидация/транзакция) или endpoint.
5. Owner/replace guard; тест.
6. ARCHITECTURE §5.3.

### 7.5. Плеер

- Состояние — store; DOM — htmlAudio; provider — мост.
- Retry только provider; persist 5 с/изменения.
- Broadcast: `broadcastId/broadcastLive`, отдельный progress key.
- Проверить live/replay/OPFS/ошибки/drawer.

### 7.6. Офлайн/PWA

- downloadManager: sequential, резерв 50 МБ, жёсткий лимит 500 МиБ, проверка квоты при usage=0, OPFS, partial.
- htmlAudio: OPFS → cache → URL; blob revoke.
- SW: pages denylist, audio/image/video CacheFirst (`forceOfflinePlugin`); manual register;
  при `activate` очищаются `pages-cache` и `pages-auth-cache`.
- Прогрев страниц/медиа — по умолчанию только в установленном PWA
  (`display-mode: standalone` или `minimal-ui`); переключатель «Прогревать офлайн-кэш всем
  посетителям» в `/admin/site?tab=settings` (site setting `features.offlineWarmAll`)
  включает прогрев для всех посетителей.
- `/api/offline/manifest` отдаёт страницы/медиа/метаданные; `/settings`
  кэшируется первым, админка исключена.
- При смене пользователя обновляются auth-страницы; уже сохранённые медиа не
  перекачиваются и не проверяются HEAD-запросами. Гостевое кэширование разрешено
  для `/settings`, `/downloads`, `/broadcasts`, `/subscription`, `/donors`, `/history` (в `pages-auth-cache`);
  строго защищённые `/bookmarks`, `/profile`, `/broadcasts/new` гостям не кэшируются.
- Auth-redirect из SW пробрасывать в браузер; не возвращать offline-shell на
  защищённый URL. Все кэшируемые HTML-навигации (public и auth) — network-first
  (таймаут 2,5 с → нормализованный кэш); после входа/смены пользователя очищать
  `pages-auth-cache`, чтобы гостевая Premium не осталась.
- Не кэшировать личные/подписочные API и админку.
- `opfsAudioFileName` для версий.

### 7.7. Админка/R2

- `requireAdmin`/full admin; published; validation.
- R2 limits из `site_settings.uploads` (image/audio/video/document), magic; rollback; delete old.
- Media library `/api/admin/r2/files` (`/admin/media`, каталог `media_assets`, SHA-256 дедупликация); очистка осиротевших объектов старше 24 ч (все папки R2) — `/api/admin/r2/orphans` (`requireFullAdmin`).
- Удаление объектов в R2 управляется `R2_ALLOW_DELETE` (`false` по умолчанию вне production для защиты общих бакетов, `true` в production).
- Замена/удаление обложек трансляций, пользовательских аватаров и медиа контента в `admin/content` — только с проверкой нормализованного ключа по всем таблицам БД (`deleteUnusedStorageMedia` / `maybeDeleteUnusedBroadcastCover` / `maybeDeleteUnusedAvatar`); прямой `deleteFromStorage` — только для отката свежезагруженного файла при ошибке валидации/БД.
- Сохранение в админке: сложные формы и модалки используют явное сохранение (`AdminFormSaveBar` + `Ctrl/Cmd+S` + dirty guard); для свитчей и inline-настроек используется `$lib/shared/lib/actions/autosave`, где структурные правки (добавить/удалить строку, drag&drop) обязаны звать `notifyAutosave(...)`. `update()` в модалке — через `preserveScroll`.
- Иконки приложения: источники в `assets/appstore-images`, пересборка `pnpm icons:generate`; вручную сгенерированные `static/pwa-*`/`favicon*` не править.
- Не размещать не-пагинируемые админ-списки: `admin/users` — SQL-пагинация по 25,
  `admin/content` — по 50 при >100 главах/иллюстрациях; поиск limit 20/30.
- PROJECT_MAP/ARCHITECTURE §9.

### 7.8. Трансляции

- `broadcastKind`, start/end/publish; chapter published.
- Access: subscription/admin/author или `broadcastViewAll`; chat flags.
- Chat limits/allowlist/reactions; illustrations via chapter timings.
- Progress/heartbeat/status; replay flags.
- Community broadcasts: `host_user_id`, active subscription или
  `featureSettings.broadcastCreateAll`, одна активная,
  старт до +30 дней, до 3/день, досрочный старт; host-only start/end/seek/
  pause/illustration/chat, удаление сообщений; список делится на
  официальные/сообщество; запись — по `saveRecording/publishAfterEnd`;
  версия озвучки — `version_id` (аудио/длительность из `chapter_audio_versions`).
  Управление аудио — только ведущий, из плеера; слушатель может лишь локально
  остановиться и продолжить с позиции ведущего. End — шапка чата / «Инфо».
  Закладки ведущего видны слушателям на полосе прогресса; вкладка «Закладки»
  и свитчер показа — только у ведущего. Доступ к просмотру/созданию
  регулируется `featureSettings.broadcastViewAll/broadcastCreateAll`; обложки —
  `broadcastCoverUploads` (off: только готовые R2-обложки книг/томов, on: своя загрузка).
- Admin broadcasts + API + tests.

### 7.9. Подписка

- `subscriptions`/sources/events/ledger; active formula.
- Manual grant/revoke/restore/block; price/notices.
- Boosty: Telegram/Discord checks; webhook.
- Blocked sessions; not a content gate.
- `broadcastCreateAll` не должен обходить истёкшую/отозванную подписку.
- `expiredAt`/последнее событие — дата окончания; `/subscription` показывает
  дату/время и нехватку доната до дня.
- Автоподписка новым: `auto_grant_new_users` + `auto_grant_days` (1–36 500),
  включается в `/admin/users`.
- Баланс: донаты − ручные amount-гранты − `balance_charge`; превращать в целые дни вперёд от `now` по текущей цене; старый срок/простой не оплачивать; при block/revoke не списывать, баланс сохранять.
- Тесты `subscriptions/domain`, `/admin/users`, `/subscription`.

### 7.10. Сайт

- `site_pages`/translators/settings; sanitize URL.
- Admin site; public loads; defaults.
- Media/mirrors; link-preview allowlist.
- Update DOCS.

### 7.11. Auth

- server/auth.ts; client session/accounts; safe `from` redirect.
- Вход из шапки/защищённой страницы сохраняет текущий путь (`?from=`);
  после OAuth возвращать на него, а не на главную.
- Roles/full admin; page-cache denylist; token not stored.
- Test both domains.

### 7.12. Тесты

- Unit `*.test.ts`; e2e `*.e2e.ts`; mocks; no real R2.
- DB integration skip without secret; cleanup.
- TESTING §7.

### 7.13. Docs

- Schema/API/flow/deploy → PROJECT_MAP + ARCHITECTURE.
- Rules → AGENTS; tests → TESTING.
- No history/audit files.

## 8. Перед сдачей

- [ ] `pnpm test:unit` (722).
- [ ] `pnpm check` 0 ошибок.
- [ ] `pnpm lint`.
- [ ] `pnpm build`.
- [ ] Ручной сценарий TESTING §8 для UI/плеера/трансляций/подписки.
- [ ] `db:generate` не создаёт лишнего.
- [ ] Нет секретов/токенов.
- [ ] Документы обновлены.

Если окружение не позволяет (нет .env/node_modules/Node 26) — укажите это и не
выдавайте непроверенное за проверенное.

## 9. Ловушки

1. Rate limit'ы/кэши in-memory на процесс: sync 120/мин, analytics 60/мин
   (+120 анонимных сессий/час на IP),
   admin/API admin 30/мин, chat 5/10 с, link-preview 20/мин, search 120/мин
   на пользователя/IP, subscription cache 10 с, active broadcast cache.
2. `broadcast_illustrations` — legacy; `chapter_illustrations` сохраняется для совместимости, основной источник — `chapter_moments`.
3. `chapters.published` default false; забытая публикация скрывает главу.
4. `buildDailyStatId`: 34 символа для default-версии, 42 — для именованной; не хардкодить длину.
5. `syncBookDetails` — `Promise.all`, не атомарно.
6. `admin/users` использует SQL-пагинацию по 25 записей, `admin/content` — по 50 при >100 главах/иллюстрациях; поиск limit 20/30.
7. `broadcastKind` ленивый; live = startedAt+duration; replay требует
   `saveRecording && publishedAt`.
8. CSP: script nonce (без `unsafe-inline`), style `unsafe-inline`; HSTS; CSRF — Origin/Sec-Fetch-Site в hooks, токенов нет.
9. `/api/user/progress/clear` — 10/мин, `/api/user/delete` — 3/час; delete
   проверяет Origin/Sec-Fetch-Site.
10. `/api/media` 302 при direct; кэш 10 МиБ/файл и 100 МиБ total; ресайз-варианты `?w=...&f=avif|webp` работают для R2-изображений (ширина `320`–`1920`).
11. OPFS-имена версий кодируются; default старый формат.
12. `role=author` исключён из статистики; управление ролями — только full admin.
13. Blocked subscription удаляет сессии; restore/revoke замораживает остаток.
14. Analytics/listen: запись и кредиты в транзакции, unique логической сессии (NULLS NOT DISTINCT), дневной кредит на listener/chapter/day и атомарная анонимная квота.
15. Автопереход на следующую главу предзагружает трек за <= 25 с и обновляет MediaSession `setPositionState`.
16. Media proxy/mirrors из site_settings; admin site управляет.
17. Удаление аккаунта обезличивает аналитику/донаты, но не удаляет их.

## 10. Отчёт

- Что изменено (файлы).
- Что проверено командами/результат.
- Что не проверено и почему.
- Какие документы обновлены.
- Риски/ограничения.
