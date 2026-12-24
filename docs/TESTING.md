# TESTING.md — тесты и проверка

Документ описывает текущий набор тестов, окружение и правила добавления.
Запуск/деплой — [OPERATIONS.md](OPERATIONS.md).

## 1. Стек

- Unit: `node:test` + `tsx`, файлы `src/**/*.test.ts`, БД не нужна.
- E2E: Playwright + Chromium, `e2e/*.e2e.ts`, `@axe-core/playwright`.
- Docker E2E: `compose.test.yml` + `Dockerfile.test`.
- CI: `.github/workflows/ci.yml`.

## 2. Unit

```bash
pnpm test:unit
pnpm test:coverage   # experimental-test-coverage
```

113 файлов, 722 тестов `test()/it()` (плюс наборы auth-cookies, bookmark-id, robots, mirror, legacy-cleanup, preferencesSync, broadcast-moderation, error-log-utils).

| Файл                                                     | Тестов | Что проверяет                             |
| -------------------------------------------------------- | -----: | ----------------------------------------- |
| `src/routes/api/analytics/analytics.test.ts`             |     30 | Валидация/даты/ID/агрегаты                |
| `src/lib/shared/lib/utils/mirror.test.ts`                |     27 | Зеркала/default/ru/auto                   |
| `src/lib/shared/lib/share.test.ts`                       |     23 | Share-ссылки/тексты                       |
| `src/lib/shared/ui/pagination/pagination.test.ts`        |     23 | Пагинация UI                              |
| `src/routes/settings/settings.test.ts`                   |     23 | Настройки/зеркала/кэш                     |
| `src/lib/shared/ui/seo/og.test.ts`                       |     18 | OG/Twitter                                |
| `src/entities/subscription/domain.test.ts`               |     13 | Дни/цена/lifetime/block/sources           |
| `src/lib/features/services/likeService.test.ts`          |     10 | Like/очередь/owner                        |
| `src/lib/ads/selector.test.ts`                           |      8 | Выбор ad-слотов/расписание                |
| `src/lib/server/site-content.test.ts`                    |      8 | Site pages/sanitize/translators           |
| `src/lib/audio-version.test.ts`                          |      7 | Ключи/OPFS-имена                          |
| `src/lib/server/site-settings.test.ts`                   |      7 | Media/mirrors normalizers                 |
| `src/lib/entities/broadcast/broadcast-player.test.ts`    |      6 | Удаление/resume replay                    |
| `src/lib/features/services/syncPolicy.test.ts`           |      6 | skip/merge/replace/switch                 |
| `src/lib/delete-confirm.test.ts`                         |      6 | Кнопки удаления                           |
| `src/lib/server/broadcasts.test.ts`                      |      6 | Kind/chat/replay                          |
| `src/lib/features/client/auth-storage.test.ts`           |      5 | Кэш без токена/TTL                        |
| `src/lib/server/storage/r2.test.ts`                      |      5 | WebP/blurhash/upload/delete               |
| `src/lib/server/telegram-id.test.ts`                     |      5 | Telegram ID из OIDC claims                |
| `src/lib/notifications/telegram-buttons.test.ts`         |      5 | Inline-кнопки Telegram и зеркала          |
| `src/lib/notifications/read-request.test.ts`             |      3 | Явный контракт ids \| all для прочтения   |
| `src/lib/notifications/telegram-message.test.ts`         |      3 | message_id и retry-политика deleteMessage |
| `src/lib/user-avatar.test.ts`                            |      4 | Аватар: URL-приоритет и инициал           |
| `src/shared/settings/preferences.test.ts`                |      2 | Sync notification categories              |
| `src/lib/admin/content-helpers.test.ts`                  |      4 | Хелперы админки/анонсы                    |
| `src/lib/features/services/historyService.test.ts`       |      4 | История/оффлайн-очередь                   |
| `src/lib/features/services/listeningTracker.test.ts`     |      8 | Heartbeat/offline/segments                |
| `src/lib/server/db/migration-safety.test.ts`             |      4 | Миграции/инварианты                       |
| `src/lib/server/db/seed.test.ts`                         |      4 | DEFAULT_BOOKS/файлы                       |
| `src/lib/server/og-preview.test.ts`                      |      4 | SSRF/allowlist                            |
| `src/lib/shared/lib/utils/social-links.test.ts`          |      4 | Соцсети                                   |
| `src/lib/volume/illustration-lock.test.ts`               |      4 | Lock иллюстраций                          |
| `src/routes/api/books/books.test.ts`                     |      4 | ETag/данные                               |
| `src/lib/audio-queue.test.ts`                            |      3 | repeat/shuffle                            |
| `src/lib/features/downloads/model/downloadUtils.test.ts` |      3 | Квота/_cors                               |
| `src/lib/donors/leaderboard.test.ts`                     |      3 | Топ доноров/приватность                   |
| `src/lib/logger.test.ts`                                 |      3 | Уровни/формат                             |
| `src/lib/server/db/errors.test.ts`                       |      3 | isUniqueViolation                         |
| `src/lib/server/feedback.test.ts`                        |      3 | safe target                               |
| `src/lib/shared/lib/utils/time.test.ts`                  |      3 | Duration                                  |
| `src/lib/shared/lib/utils/validation.test.ts`            |      3 | Текст/секунды/hex                         |
| `src/entities/analytics/stats.test.ts`                   |      2 | Агрегаты/окна статистики                  |
| `src/entities/analytics/most-replayed.test.ts`           |      7 | Most Replayed: buckets/score/SVG path     |
| `src/lib/shared/lib/utils/format.test.ts`                |      2 | Bytes                                     |
| `src/lib/shared/lib/utils/safeRedirect.test.ts`          |      2 | Internal path                             |
| `src/shared/constants/strings.test.ts`                   |      1 | Словарь                                   |
| `src/lib/shared/lib/utils/pagination.test.ts`            |      1 | clamp/count                               |
| `src/lib/shared/lib/utils/slugify.test.ts`               |      1 | Транслит                                  |
| `src/lib/volume-audio.test.ts`                           |      1 | Аудио тома                                |

Особенности: r2.test пишет во временный каталог; seed.test не требует БД;
listeningTracker импортирует Dexie и переносит отсутствие IndexedDB;
migration-safety проверяет инварианты миграций без живой БД.

## 3. E2E

```bash
BETTER_AUTH_SECRET='test-secret-at-least-32-characters-long-key' \
BETTER_AUTH_ALLOWED_HOSTS='localhost,localhost:4173' \
BETTER_AUTH_FALLBACK_URL='http://localhost:4173' \
pnpm exec playwright test --workers=1
```

Или `pnpm test:e2e`: `pretest:e2e` собирает build и ставит только Chromium, затем
Playwright сам поднимает `vite preview` на 4173 (`reuseExistingServer:false`).
Аргументы работают в обоих видах: `pnpm test:e2e --grep ...` и
`pnpm test:e2e -- --grep ...`. Для CI по-прежнему используется прямой
`pnpm exec playwright test --workers=1` после отдельного build.

`delete-account.integration.e2e.ts` пишет в БД только при loopback-хосте
(`localhost`/`127.0.0.1`/`::1`) или сервисе `test-db` из `compose.test.yml`
(БД `*_test`). Для удалённой/иной БД нужен явный `E2E_ALLOW_DB_WRITES=1`;
`TEST_DATABASE_URL` имеет приоритет над `DATABASE_URL`.

`playwright.config.ts`: `pnpm exec vite preview` на 4173, chromium, `timeout: 60s`,
`expect.timeout: 10s`, `outputDir: test-results`, `testMatch **/*.e2e.{ts,js}`,
`reuseExistingServer:false`.

10 файлов, 60 прогонов:

| Файл                                | Тестов | Что проверяет                           |
| ----------------------------------- | -----: | --------------------------------------- |
| `a11y.e2e.ts`                       |      1 | Axe: /, /books, /about, /auth           |
| `auth.e2e.ts`                       |      6 | Telegram/Discord redirects/errors       |
| `bookmark-sync.e2e.ts`              |      1 | offline bookmark → POST                 |
| `catalog.e2e.ts`                    |      1 | Каталог/фильтр (seed)                   |
| `delete-account.integration.e2e.ts` |      3 | Реальное удаление + каскады             |
| `modal-responsive.e2e.ts`           |      1 | Модалка в альбомной ориентации          |
| `navigation-and-content.e2e.ts`     |      4 | Community/support/mobile/admin redirect |
| `profile.e2e.ts`                    |     14 | Профиль/accounts/delete                 |
| `session-isolation.e2e.ts`          |      5 | logout/expiry/owner                     |
| `sync-data-safety.e2e.ts`           |     10 | 401/guest/offline/switch/consent        |

Моки: OAuth-домены, `/api/user/sync`, auth-session, accounts; fixtures/page-objects
нет.

## 4. Docker E2E

```bash
pnpm test:docker
pnpm test:docker:down
```

Postgres 18 tmpfs + Playwright; `db:migrate` → `db:seed` → `build` → test.

## 5. Pre-commit и CI

- Локальный pre-commit хук: `.githooks/pre-commit` (активируется через `core.hooksPath`
  при `pnpm install` / `prepare`). Для коммитов с кодом автоматически запускает
  `pnpm lint` → `pnpm check` → `pnpm test:unit` (с `PRECOMMIT_BUILD=1` также `pnpm build`);
  для коммитов только с документацией/CI проверяет Prettier по staged-файлам.
  Полный локальный прогон: `pnpm quality`.
- `.github/workflows/quality.yml` — переиспользуемый quality gate (`workflow_call`):
  `install --frozen-lockfile` → `lint` → `check` → `test:coverage:check` → `build`.
- `.github/workflows/ci.yml`: на `pull_request`/`push` в `dev`, `test`, `main` и
  вручную (`workflow_dispatch`): job `quality` (вызов quality.yml) → job `e2e`
  с Postgres 18, Node 26, pnpm 11.7.0:
  `db:migrate` → `db:generate` → `git diff --exit-code -- drizzle` → `db:seed` →
  `test:db` → `build` → `playwright install chromium` → `playwright test --workers=1`.
- `deploy-dev.yml` / `deploy-test.yml` / `deploy-prod.yml`: job `quality`
  (тот же quality.yml) → `image` → `deploy`; при `workflow_dispatch` с
  `skip_build=true` quality/image пропускаются, webhook `deploy` выполняется.

Env: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_ALLOWED_HOSTS`,
`BETTER_AUTH_FALLBACK_URL`, `ORIGIN`.

## 6. Покрытие

`pnpm test:coverage:check` — unit-набор с порогом покрытия (линии 78%, ветви 70%,
функции 65%); этот же шаг входит в CI quality gate. Отчёт без порога —
`pnpm test:coverage`. Из знаменателя исключены только type-only модули
(`shared/types/{auth,broadcast-picker,index,media-library,notifications,server-rows,showcase}.ts`,
`entities/chat/types.ts`, `features/admin/ui/content/types.ts`) и dev-скрипты
`scripts/**`; runtime-модули с типами (`shared/types/site.ts`, `entities/ad/types.ts`)
остаются в покрытии.

Покрыто: аналитика/даты, OG/share, пагинация, настройки, зеркала, sync policy,
likes, auth-storage, download utils, safe redirect, validation, seed, R2,
broadcast kind/chat/replay, subscription domain, site content/settings,
feedback, OG-preview, illustration lock, migrations.

E2E: auth, profile, delete-account, catalog, a11y, navigation, sync safety,
bookmark flush, session isolation; client guard профиля и logout-переходы.

Не покрыто: `downloadManager`, `audioStore`, `audio-provider`, `html-audio`,
admin form actions, broadcast API/live UI, subscription UI, media proxy,
metrics/health, hooks/CSP, OPFS/WebLocks в реальном браузере.

## 7. Как добавлять

Unit: файл рядом, `*.test.ts`, `node:test`; не писать в `static/uploads`,
не ходить в реальный R2; для Dexie — чистая логика или перенос отсутствия
IndexedDB.

E2E: `e2e/*.e2e.ts`, мокать OAuth/сеть, не добавлять реальные переходы;
интеграционные с БД — `test.skip(!secret)`, чистить данные; webServer — preview 4173.

## 8. Ручная проверка

1. Гость: книга/глава/прогресс после refresh; лайк → модалка входа.
   В альбомной ориентации модалки не шире экрана, тело прокручивается, кнопки
   действия доступны; модалки страницы поддержки не затрагиваются.
2. Вход существующего с гостевыми данными → consent; отказ чистит.
3. Logout→другой аккаунт: данные/очередь не текут.
4. Offline: закладка/прогресс/лайк → online flush.
5. Скачивание/OPFS/отмена; версия; удаление с broadcast-чатом.
6. Плеер: play/seek/speed/volume/sleep/undo/auto/Space.
7. Трансляция: live sync, heartbeat/listeners, чат/реакции/replay, удаление
   админом → плеер очищается.
8. Подписка: статус, Boosty-источник, grant/revoke/block, цена/уведомление,
   blocked login.
9. Админка: content published/тайминги/R2 picker; broadcasts; site; users;
   переключатель автоподписки и дни (минимум 1) для новых пользователей.
   Edit-формы content/site/broadcasts сохраняются автосохранением без кнопки,
   ошибки валидации видны в toast внизу экрана, а не только сверху страницы.
10. Подписка: истёкшая дата/время, нехватка доната до дня, кнопка
    создания трансляции без подписки → баннер.
11. Logout с `/subscription`: уход с приватного состояния; повторный
    `/subscription` без входа показывает гостевую CTA-страницу.
12. Гостевая `/subscription` → вход → возврат: показывается авторизованная
    Premium, не гостевая копия из SW-кэша.
13. Вход с `/donors`: `/auth?from=%2Fdonors` после входа возвращает на
    `/donors`; SW не отдаёт старую приватную страницу.
14. Иллюстрации: группы по главам, скрытые превью, клик/таймкод, свитчер.
15. Поддержка: скрытие блока «Кошелёк» без Telegram/крипто, 3 цвета карт,
    пустые подписи, Walt send-screen.
16. Статистика тома/глав: дробные лайки/часы с одним знаком (`1,2`).
17. Гость открывает `/settings` без редиректа; настройки PWA работают.
18. PWA install/offline/update; смена пользователя не перекачивает кэш.
19. A11y: axe на ключевых страницах.
20. Админка → сайт → настройки: лимиты image/audio/video/document
    сохраняются автоматически, значения 1–2048 МБ; превышение отклоняется.
21. Свитчер обложек: off — в `/broadcasts/new` нет загрузки, есть только
    готовые обложки R2; on — доступна своя загрузка с лимитом изображений.
22. Горизонтальные полосы (тома в админке, таблицы) листаются колесом без
    Shift; средний клик по ссылке открывает новую вкладку.
23. Тайминги иллюстрации: ползунок и таймкод; datetime/date — поле открывает
    модальное окно: календарь слева, часы и минуты справа (на мобильном — ниже).
24. Стикеры: импорт `t.me/addstickers/<name>` в `/admin/broadcasts/assets` →
    превью → прогресс в карточке набора → появление в пикере чата. Повторный
    импорт обновляет набор, не воскрешает скрытые и сохраняет старые сообщения;
    R2-очистка и `/admin/media` не считают используемые стикеры сиротами.
25. Google Drive: `/admin/content` → том → «Импорт из Google Drive» → ссылка
    `https://drive.google.com/drive/folders/<id>` → подпапка → чекбоксы MP3 →
    mapping/конфликты → импорт. Новые главы появляются `published=false` с
    `durationSeconds=0` (длительность пересчитывается в карточке), существующие —
    только после явного выбора, меняется лишь `audioUrl`/`audioSizeBytes`.
    Прогресс идёт по частям; ошибка файла не отменяет остальные. Проверить
    отсутствие дублей при повторном запуске, `content-range` >100 МиБ, обрыв
    multipart → abort. Закрытие диалога во время job и повторное открытие
    восстанавливает прогресс из sessionStorage; после рестарта — 404 и повтор.

26. UI/UX-доска (только dev, только admin/author): `pnpm dev` → `/dev/ui-board`.
    Без admin-сессии (и для обычного user) доска отдаёт 404; в production — 404.
    Проверить: pan (ЛКМ по фону / Space+drag), wheel-zoom к курсору, `+`/`−`/Reset,
    прыжки по всем 16 уровням (tokens → shared/ui → entities → features → widgets →
    chrome → modals → inventory → pages → mobile → broadcast → chat → player → dnd →
    icons → breakpoints), свитчер темы, свитчер «Точки» (зернистость фона), Debug
    Outlines, поиск по содержимому, свитчи «Есть / Форс / Придумано» (real/forced/mock).
    Проверить живые модалки, admin-страницы и вкладки в iframe, 24+ mobile-артборда
    (портрет/ландшафт и 320/390/430/768/1024), breakpoint-lab и ссылки «разложить ↗»
    в разрешённых секциях → новая вкладка `/dev/ui-board/breakdown` (tokens, shared/ui,
    inventory, icons); в tokens/shared-ui/inventory/icons ссылок быть не должно.
    `node scripts/ui-board-icons.mjs --check` — каталог 157 lucide + 13 brand актуален.
    Проверить ленивую загрузку: на старте активен только tokens (~800 DOM-узлов, 0 iframe),
    переход по кнопке подгружает целевой раздел, уход выгружает offscreen-секции;
    поиск первый раз догружает все разделы (~1.5 с), после очистки снова оставляет
    только видимые. Открытый заново раздел/iframe должен восстанавливаться.
