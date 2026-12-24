# UI-рефакторинг: программа, статус и Definition of Done

Цель — разложить весь UI проекта на самостоятельные компоненты, привести их к общей
визуальной системе и убрать дубликаты. Доска `/dev/ui-board` — витрина и живой
статус, а не самостоятельная система приёмки. Источник статуса в коде:
`src/lib/widgets/ui-board/parts/refactor-progress.ts`, секция `REFACTOR` на доске.

## Статус и ограничения

Все 16 срезов в `refactor-progress.ts` имеют статус `done` (16/16). Это полнота
списка срезов, а не полнота UI-каталога: после приёмки остаются известные пробелы.

- на доске нет specimen’ов для 10 папок `shared/ui`: `accordion`, `avatar`,
  `breadcrumb`, `drawer`, `dropdown-menu`, `item`, `label`, `seo`, `separator`, `table`;
- widget-классификация применена (этап 4): в `src/lib/widgets` добавлены
  `volume-header`, `volume-chapters-tab`, `volume-illustrations-tab`,
  `volume-bookmarks-tab`, `volume-discussion-panel`, `book-tabs`, `ad-banner`,
  `media-library-browser`, `broadcast-playlist-editor`, `broadcast-program-panel`;
  page-level композиции зафиксированы слоем `pages` в `scripts/fsd-pages.mjs`;
  секция доски `level-widgets` переименована в `feature compositions` и содержит
  только feature-композиции (`broadcast-chat`, `SubscriptionPage`, карточки
  `AdminAnalyticsPage`, page-bound секции и т.п. остаются в `features`);
- крупные файлы: `audio-provider.svelte` — 1134 строки, `GlobalPlayer.svelte` — 772,
  `AdminContentPage.svelte` — 626, `SettingsPage.svelte` — 563 — требуют разложения;
- `docs/FSD.md` актуализирован: layers/pages, widget-переносы, `fsd-pages.mjs` и FSD-07;
- доска — кураторская выборка, а не полный атлас (см. следующий раздел).

Доска снова admin/author-only; полный цикл проверок пройден на момент приёмки.

## Правила программы

1. Один срез — один владелец. Параллельно можно вести только непересекающиеся срезы.
2. Общие `shared/ui` и токены меняет один выделенный владелец; остальные используют
   публичные API через barrel.
3. Каждый срез проходит один связный проход: аудит → извлечение → миграция usage →
   удаление дублей → стиль → проверки → обновление доски/статуса. Не откладывать
   стиль и дубликаты в отдельную волну по тем же файлам.
4. После принятого среза обновить `refactor-progress.ts`: `partial` → `in_progress`
   → `done`; для `done` на доске должны быть живые `real`-specimen'ы новых компонентов.
5. Доска `/dev/ui-board` dev-only и доступна только admin/author; гостю/user и
   production отвечает 404 (`requireUiBoardAccess` в `src/lib/server/ui-board-access.ts`).

## Definition of Done самостоятельного компонента

- лежит в своём FSD-слое; публичный API оформлен через `index.ts`;
- не читает route-данные и не зависит от `page` / конкретного URL; page-контейнер
  передаёт типизированные props;
- нет дублирования разметки и стилей: повтор уже вынесен в общий компонент/токен;
- используются токены и существующие примитивы (`Button`, `Badge`, `Alert`,
  `StatusBadge`, `Empty`, `Skeleton`, `Progress`, overlay и т.д.);
- все usage мигрированы, мёртвый код и дубликаты удалены;
- состояния (loading / empty / error / disabled, где осмысленно) представлены на
  доске с честным provenance (`real` для настоящих props);
- проверки среза зелёные: scoped lint, `pnpm check`, затронутые unit/e2e,
  при UI-изменении — build и визуальная проверка (светлая/тёмная тема, mobile);
- статус среза и запись в `refactor-progress.ts` обновлены.

## Базовые метрики (измерено на старте программы)

- 357 production Svelte-файлов (без `ui-board` и dev-маршрутов);
- 58 075 строк Svelte;
- 29 файлов >500 строк = 30 805 строк (53% UI-кода) — приоритет для разложения.

## Кураторская выборка и покрытие

`/dev/ui-board` — кураторская витрина, а не полный атлас всех файлов. На 2026-12-24:
186 specimen’ов против 911 production Svelte-файлов (без `ui-board` и dev-маршрутов).
Отсутствие specimen’а не означает отсутствие компонента. `Inventory` автоматически
перечисляет только `.svelte`-файлы; `.ts`-слои `app`, `entities`, `server` видны
только счётчиками/путями и не получают specimen’ов на UI-доске.

Цель покрытия — не specimen на каждый файл, а **минимум один specimen на каждую папку**
`shared/ui`, `widgets/*`, `features/*`, `entities/*` (или явно задокументированное
исключение). Текущий разрыв по `shared/ui` — 10 папок из списка выше.

## Порядок волн

1. Контракт и доска готовности (этот документ, `REFACTOR`-секция).
2. Пилот `downloads` — эталон для остальных.
3. Параллельные вертикальные срезы: player/chrome, broadcasts, subscription/settings,
   admin (site/content/users/media/broadcasts/rest), volume, support, остальные.
4. Глобальная консолидация дублей и стиля.
5. Вернуть admin-only доступ к доске; финальные проверки/документация.

## Проверка и обновление доски

- после изменений: `pnpm lint`, `pnpm check`, unit/build; E2E — по необходимости;
- на доске: поиск по затронутому компоненту, его specimen и provenance;
- при изменении состава файлов проверить `node scripts/ui-board-icons.mjs --check`
  и счётчики inventory;
- ручная проверка страницы `/dev/ui-board`: все нужные iframe-галереи показывают
  содержимое после перехода, а статус среза наверху доски соответствует коду.

## QA-чек-лист покрытия

- [ ] каждая папка `shared/ui`, `widgets/*`, `features/*`, `entities/*` имеет минимум
      один specimen на доске или явно задокументированное исключение;
- [ ] при добавлении/удалении папки обновить этот список и проверить `Inventory`;
- [ ] счётчики specimen’ов и production-файлов не выдавать за доказательство полноты
      покрытия без проверки по папкам.
