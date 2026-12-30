# DOMAIN.md — предметная область, глоссарий и инварианты

Документ фиксирует **смысл** сущностей и правила. Технические детали —
[ARCHITECTURE.md](ARCHITECTURE.md) и [PROJECT_MAP.md](PROJECT_MAP.md).

## 1. Глоссарий

### Контент

| Термин                             | Смысл                                                                                                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Book / книга**                   | Серия; верхний уровень каталога.                                                                                                                                                    |
| **Volume / том**                   | Часть книги; содержит главы и иллюстрации; флаг `published`. Неопубликованный том не виден публично, но доступен admin/author.                                                      |
| **Chapter / глава**                | Единица аудио: URL, длительность, Telegram-пост, флаг `published`. Неопубликованная глава не видна публично.                                                                        |
| **Illustration / иллюстрация**     | Картинка тома; может быть привязана к главам с таймингом.                                                                                                                           |
| **Chapter moment / момент**        | `chapter_moments`: глава + `version_id` + название + `timestamp_seconds` (+ опциональная `illustration_id`). Используется на полосе прогресса плеера, в списке моментов и в эфирах. |
| **Moment submission / заявка**     | `moment_submissions`: предложенный пользователем таймкод/иллюстрация на модерацию (`pending`/`approved`/`rejected`); регулируется флагами и whitelist/blacklist.                    |
| **Media asset / медиафайл**        | `media_assets`: проиндексированный объект в R2/локальном хранилище с SHA-256 дедупликацией, размерами, blurhash, папкой и тегами.                                                   |
| **Audio version / версия озвучки** | Альтернативная озвучка главы; `versionId`, URL, длительность, диапазон глав.                                                                                                        |
| **Broadcast / трансляция**         | Эфир на основе главы: расписание, live, запись/replay, чат, иллюстрации, просмотры.                                                                                                 |
| **Track / трек**                   | Элемент очереди плеера; для трансляции содержит `broadcastId/broadcastLive`.                                                                                                        |
| **Catalog / каталог**              | `/books`: SSR-список книг с клиентским фильтром.                                                                                                                                    |
| **Showcase / витрина**             | Главная: карусель книг с изображением/видео.                                                                                                                                        |

### Пользователь, подписка, активность

| Термин                         | Смысл                                                                                                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Guest / гость**              | Без входа; слушает/скачивает/имеет локальные закладки; лайки и трансляции требуют входа.                                                                        |
| **User / пользователь**        | Запись `user`; `role = user/admin/author`.                                                                                                                      |
| **Author / автор**             | Привилегированная роль: доступ к контенту/админке, но не к управлению ролями; исключается из статистики; при назначении предыдущий автор сбрасывается в `user`. |
| **Session / сессия**           | better-auth cookie + локальный кэш без токена.                                                                                                                  |
| **Subscription / подписка**    | Доступ к закрытому сообществу и трансляциям; ручная, lifetime, Boosty-источник.                                                                                 |
| **Subscription source**        | Telegram-группа или Discord-роль, подтверждающая Boosty-подписку.                                                                                               |
| **Manual grant**               | Ручная выдача дней/суммы админом.                                                                                                                               |
| **Lifetime**                   | Бессрочная подписка.                                                                                                                                            |
| **Block / Revoke**             | Блокировка (удаляет сессии) / отзыв с заморозкой остатка.                                                                                                       |
| **Price notice**               | Уведомление о смене цены дня; можно закрыть.                                                                                                                    |
| **Donation ledger**            | Неизменяемый журнал донатов; `idempotency_key`; источник `ton` для криптопереводов.                                                                             |
| **Crypto wallet**              | Привязанный TON-кошелёк; raw-адрес уникален; донаты учитываются только после ton_proof (verified_at).                                                           |
| **Listening progress**         | Позиция главы/версии; GREATEST, sticky completed.                                                                                                               |
| **Listening session**          | Heartbeat: секунды и время начала.                                                                                                                              |
| **Daily stats**                | Агрегат по UTC-дате, книге, главе, версии, пользователю.                                                                                                        |
| **Like**                       | Лайк тома/главы с версией; счётчик — сумма.                                                                                                                     |
| **Bookmark**                   | Точка/диапазон в главе + заметка.                                                                                                                               |
| **Broadcast listener/view**    | Присутствие в live (`broadcast_listeners`) и просмотр (`broadcast_views`).                                                                                      |
| **Broadcast progress**         | Live/replay позиция пользователя в трансляции.                                                                                                                  |
| **Broadcast message/reaction** | Чат эфира и эмодзи-реакции.                                                                                                                                     |
| **Sync queue / owner**         | Локальные мутации и их владелец.                                                                                                                                |

### Сайт, плеер, инфраструктура

| Термин                              | Смысл                                                            |
| ----------------------------------- | ---------------------------------------------------------------- |
| **Site page**                       | Редактируемая страница about/support/community (`site_pages`).   |
| **Translator**                      | Переводчик с соцсетями; связь с user.                            |
| **Site settings**                   | `media` (proxy/direct) и `mirrors` (CDN-хосты).                  |
| **Mirror**                          | CDN-хост с ролью default/ru/none; auto выбирает RU на RU-домене. |
| **Media proxy**                     | `/api/media`: safe key, Range, кэш; 302 direct/fallback R2.      |
| **OPFS**                            | Хранилище скачанного аудио; безопасные имена версий.             |
| **Sleep timer / Undo seek**         | Таймер сна и отмена seek.                                        |
| **R2**                              | Cloudflare R2 для медиа.                                         |
| **Traefik / better-auth / Drizzle** | Reverse proxy / auth / ORM.                                      |

## 2. Иерархия и идентификаторы

```text
Book 1─N Volume 1─N Chapter 1─N ChapterAudioVersion
                         └─N ChapterMoment (──? Illustration)
User 1─N MomentSubmission ──> Chapter / ChapterMoment / Illustration
Chapter 1─N Broadcast 1─N BroadcastMessage 1─N BroadcastReaction
User 1─1 Subscription, 1─N SubscriptionSource/Event/PriceNotice
User 1─N BroadcastProgress/Listener/View
```

| Сущность                        | ID/формат                                                      |
| ------------------------------- | -------------------------------------------------------------- |
| book                            | до 128; seed slug; админка slug/8 random                       |
| volume                          | `{bookId}_vol_{n}_{slug или 6random}`; seed `{bookId}_vol_{n}` |
| chapter                         | `{volumeId}_ch_{n}_{6random}`; seed `{volumeId}_c{n}`          |
| illustration                    | `ill_{volumeId}_{8random}`; seed `{volumeId}_ill_{n}`          |
| chapter_audio_version           | `{chapterId}:{versionId}`                                      |
| chapter_illustration            | UUID 36                                                        |
| broadcast                       | UUID 36                                                        |
| broadcast message/reaction/view | UUID 36; реакция PK(message,user,emoji)                        |
| bookmark                        | UUID 36                                                        |
| listening session               | UUID 36                                                        |
| daily stat                      | date + 3–4 хэша; 34 символа для default, 42 для именованной    |
| subscription                    | PK user_id                                                     |
| subscription source             | PK(user_id, provider)                                          |
| donation                        | UUID + unique idempotency_key                                  |
| site page                       | PK key `about/support/community`                               |
| translator                      | UUID 36                                                        |
| user                            | Telegram numeric string / Discord ID                           |
| local progress/like key         | `chapterId` для default, `chapterId::versionId` иначе          |
| local broadcast progress        | `broadcast-progress:<broadcastId>`                             |

Порядок — `volume_number`, `chapter_number`, `sort_order`, а не ID.
Уникальность: `UNIQUE(book_id, volume_number)`,
`UNIQUE(volume_id, chapter_number)`,
`UNIQUE(chapter_id, illustration_id)`.

## 3. Контент

1. **Иерархия.** Удаление книги каскадно удаляет тома, главы, иллюстрации,
   прогресс/лайки/закладки, сессии, статистику, главы иллюстраций и трансляции.
2. **Публикация.** `chapters.published` default false; публичные API/SSR
   отдают только true. Seed и старт эфира выставляют true. Неопубликованная
   глава скрыта, но существует. `volumes.published` default true (миграция
   0057), но новый том из админки по умолчанию черновик (`false`); публичные
   запросы исключают неопубликованные тома, прямой URL тома — 404 не-админу.
3. **Обязательные поля.** `chapters.audio_url` и `duration_seconds` (double,
   ≥0). Длительность может быть 0.
4. **Статус и метки.** `books/volumes.status` — ongoing/completed/hiatus/dropped
   (CHECK). Бейдж статуса: «Завершен» для completed, иначе «Выходит».
   `volumes.display_label` заменяет «Том N» у ненумерованных/неофициальных
   томов, `volumes.badge_label` — необязательная свободная метка
   («Фанфик», «Спецвыпуск», «Бонус») на карточке и странице тома.
   `volumes.volume_number` может быть NULL у неофициального тома; порядок
   задаётся отдельным `volumes.sort_order` (по умолчанию сохраняет старый
   номер) и не зависит от публичной нумерации.
5. **Цвет.** `theme_color` — 6 hex или NULL (CHECK).
6. **Иллюстрации.** `sort_order` целый; у `(volume_id, sort_order)` уникальности
   нет. Для главы — уникальная пара (chapter, illustration) и `show_at_seconds`.
   В интерфейсе тома иллюстрации сгруппированы по главам; без привязки —
   «Иллюстрации тома». Все скрыты по умолчанию: открываются по достижении
   таймкода/завершению главы или по клику в текущей сессии. Переключатель
   «Показать все» действует только в текущей сессии; максимальный прогресс
   прослушивания сохраняет открытие между перезагрузками и устройствами.
7. **Telegram.** `telegram_post_url` — полная ссылка или `channel/123`;
   парсер приводит к `channel/123`. Поле есть и у главы (основная озвучка), и у
   `chapter_audio_versions` — у архивной версии может быть свой пост.
8. **Версии.** `default` — базовая озвучка (не строка таблицы); `old` — preset.
   `audioPromote` запрещает делать основной объединённую версию.
9. **Витрина.** `home_image_url`, `video_url`, `sort_order` — отдельно от
   обложки; порядок главной/каталога. Позиции мобильного кадра хранятся в
   `home_image_*_x/y` и `home_video_*_x/y` (portrait/landscape, 0–100%; 50 = центр).
10. **Seed.** 2 книги/4 тома/10 глав (`published:true`)/4 иллюстрации; все
    главы на `/audio/sample.mp3` 1123 с.

## 4. Трансляции

- **Состояния:** scheduled (нет startedAt), live (startedAt + duration),
  ended (endedAt без publish), published (endedAt + publishedAt).
- **Запуск:** `startBroadcast` ставит startedAt и публикует главу.
- **Конец:** `endBroadcast` ставит endedAt; если `saveRecording &&
publishAfterEnd` — publishedAt; иначе запись недоступна; без
  `saveRecording` чат удаляется.
- **Доступ:** список публичный (live/published); деталь/аудио/чат — вход;
  по умолчанию активная подписка или admin/author, `broadcastViewAll`
  открывает их всем авторизованным. Гость видит CTA. Создание/управление
  community-эфиром требует активной подписки; кнопка создания показывается и
  без неё, но открывает баннер с CTA. Истёкшая подписка не продлевается
  старым `broadcastCreateAll`.
- **Live:** та же глава; позиция = `now - startedAt`, синхронизация по
  `serverNow`; replay — с серверного прогресса; live всегда с края.
- **Программа:** `broadcast_items` — упорядоченный список глав (`position`) со
  снимком метаданных/аудио и `version_id` у каждого item; `broadcasts.chapter_id`
  и `version_id` дублируют первую главу, `current_item_id` — текущий item.
  Редактор `/broadcasts?create=1` шлёт hidden `items` JSON `[{chapterId,versionId}]`
  (до 100, fallback старых `chapterId/versionId`), валидирует published
  главы/тома и версии; update переиспользует id существующих строк и не меняет
  программу, если на её items уже ссылаются `broadcast_timeline_segments`.
  В модалке «Добавить главы» — книги → тома → главы с поиском и обложками
  томов (у тома видно общее время всех глав); чекбокс тома (indeterminate)
  выбирает/снимает все опубликованные главы тома. В редакторе модалка
  открывается с отмеченными текущими главами и применяет изменение набора
  (новые в конец, снятые убираются), лимит 100; версия озвучки меняется
  селектом в строке программы. Обложку эфира можно выбрать из любого изображения
  R2. Обложки и суммарное время томов показываются и в программе на странице эфира.
- **Программа в LIVE:** ведущий community-эфира, а также admin/author
  официального эфира могут прямо во время эфира добавлять опубликованные
  главы в конец и убирать только ещё не прозвучавшие пункты (без сегментов в
  `broadcast_timeline_segments`; текущий и уже звучавшие защищены). В карточке
  программы видны «Прослушано N из M» (пункты с закрытым сегментом), галочки,
  «в эфире» и «не прозвучало» для завершённого эфира.
- **Replay-паузы:** реплей выдерживает длительность разрыва program time (время
  идёт, аудио молчит), но сам плеер остаётся в состоянии воспроизведения —
  прогресс продолжается, это не пользовательская пауза. Показывается кнопка
  «Пропустить паузу»; свичер «Пропускать паузы» в «Инфо» (localStorage)
  автоматически перескакивает паузы. Сообщения чата, отправленные во время
  паузы, остаются в истории с привязкой к program time. Плеер режет сегмент на
  `audioEndSeconds`, а общая шкала показывает таймкод, главу и локальное время
  во всплывающей подсказке; клик по времени переключает время эфира ↔ время
  главы в LIVE и replay. У завершённого эфира длина replay равна endedAt − startedAt
  (времени эфира с паузами), но не меньше конца последнего реального сегмента;
  хвост по расписанию без фактического эфира не добавляется.
- **Своя трансляция:** подписчик (или любой авторизованный при
  `broadcastCreateAll`) создаёт эфир на опубликованной главе (`host_user_id`),
  одна активная/запланированная, старт до +30 дней, до 3 в день; может начать
  досрочно. Позицией управляет ведущий
  (`playback_position_seconds/updated_at/playing`): seek, пауза и продолжение
  применяются ко всем слушателям; эфир завершается ведущим или по достижении
  конца главы. Ведущий в любой момент показывает иллюстрацию главы всем
  (`active_illustration_id`), не дожидаясь `show_at_seconds`, и модерирует чат.
  Запись/публикация — по тем же флагам, что у админских эфиров. Если у главы
  есть альтернативные озвучки, выбирается `version_id`; аудио и длительность
  берутся из `chapter_audio_versions`, иначе — из главы.
- **Scheduled:** тот же layout; вместо Play — countdown; при старте клиент
  обновляет state и включает аудио автоматически (autoplay может быть
  заблокирован браузером).
- **Чат:** live/replay с `chat_enabled`; для scheduled — за 1 час до старта;
  500 символов, 5 сообщений/10 с.
  В `published` replay чат read-only для всех ролей (включая admin/author и host):
  `pin/unpin`, `mute/unmute`, `purgeUser`, `delete`, host `chat/slowMode` и
  `POST/PATCH` сообщений запрещены на API (409) и скрыты в UI (`canModerateChat=false`,
  открытые меню/selection сбрасываются); pinned-сообщение остаётся read-only,
  удалённые не восстанавливаются. Live-модерация сохраняется.
  Ссылки только Telegram/Boosty/Discord/сайт; reply, теги иллюстраций, реакции
  из админского `broadcast_reaction_emojis` (первые 7 — быстрый ряд, остальные —
  раскрываемый пикер), нельзя реагировать на своё; страница 30. У сообщения
  показывается локальное `createdAt` (время отправки); ПКМ/меню (и три точки на
  touch) открывает Telegram-меню: быстрые реакции, reply, копирование, pin и
  модерация для ведущего, edit/delete своего сообщения до `ended_at`. PATCH
  `.../messages/[messageId]` проверяет владельца и пишет `edited_at`; live-правки
  доставляются poll'ом через `editedAfter`. Вложения: `tagged_illustration_ids`
  и `tagged_moment_keys` (ключи `BroadcastProgramMoment`); карточки показывают
  том, главу и оба времени. В меню сообщения показаны три времени: отправлено, program time и время в главе.
  Меню даёт «Выбрать» и multi-select (нижняя панель: счётчик, копирование,
  удаление). Мут и удаление — по одной кнопке с подменю; полное удаление
  сообщений пользователя подтверждается прямо в меню. Сообщения только из эмодзи,
  а также стикеры и GIF рендерятся без пузыря; emoji-only масштабируются по числу
  эмодзи, подпись набора у стикера не показывается. Emoji picker: поиск,
  «Недавние» только из фактически отправленных сообщений, нижние табы
  «Эмодзи / Стикеры / GIF»; эмодзи идут вертикальной лентой по категориям,
  стикеры и GIF — вертикальными лентами наборов; выбор категории/набора
  прокручивает к секции. На мобильных picker заменяет блок чата, на десктопе это
  popover. Редактирование сообщения идёт через input чата (баннер редактирования),
  не в пузыре; изменённое сообщение получает подпись «изменено». Есть плавающие
  кнопки «к следующему упоминанию» (счётчик уменьшается после перехода) и «в
  конец», а multi-select/ПКМ-меню подсвечивают выбранное сообщение с внутренними
  отступами. Себя в @-подсказках и mention-паттерне нет. В picker последний таб
  запоминается, у стикеров/GIF есть «Недавние» и поиск по названию/эмодзи,
  селектор наборов — иконки из обложек. После завершения (`ended`) показывается
  только обложка с текстом «Трансляция завершилась»; stage/табы/чат/плеер эфира
  не рендерятся, broadcast-трек закрывается из audioStore. Вложения `sticker_id`/`gif_id`.
- **Каталог ассетов чата:** `broadcast_reaction_emojis`, `broadcast_sticker_packs`,
  `broadcast_stickers`, `broadcast_gif_packs`, `broadcast_gifs`; админка
  `/admin/chat` управляет реакциями, наборами стикеров (webp/tgs +
  видео-стикеры webm) и GIF-наборами (mp4/webm), файлы — в R2. Скрывать и
  удалять можно набор целиком и отдельный стикер/GIF; названия наборов
  меняются, иконка набора (`cover_sticker_id`/`cover_gif_id`) выбирается из
  элемента, у стикеров есть `emoji` для поиска. Добавление стикеров/GIF в админке —
  drag&drop на панель набора или модальный `R2FilePicker` с выбором из R2 и загрузкой;
  в модалке GIF/видео и TGS-стикеры показываются анимированными превью с типом. Импортированы Telegram-наборы
  Albedo (Overlord), Homer Simpson, Rick and Morty. В карточке сообщения GIF —
  видео, подпись набора у стикера не показывается.
- **Импорт Telegram-наборов:** в `/admin/chat` → «Стикеры» можно вставить
  `https://t.me/addstickers/<name>`, увидеть превью и импортировать/обновить набор.
  Сервер вызывает `getStickerSet` → `getFile` → скачивает файлы в R2 (`broadcasts/`),
  проверяет формат и лимиты (`regular`, ≤120; WebP ≤512 КБ, TGS ≤64 КБ, WebM ≤256 КБ)
  и создаёт/обновляет `broadcast_sticker_packs`/`broadcast_stickers`; `mask`/`custom_emoji`
  отклоняются. Импорт идёт in-process worker'ом с прогрессом в
  `import_state/import_total/import_done/import_error`; хранятся `source`,
  `telegram_set_name`, `telegram_sticker_type`, `last_synced_at`, `telegram_file_id`,
  `telegram_file_unique_id`, `width/height/file_size`. Повторный импорт — sync: новые
  стикеры добавляются, исчезнувшие получают `source_removed_at` (не удаляются; старые
  сообщения продолжают рендериться), локальные `is_active`/обложка/название/emoji
  сохраняются. Ручные наборы остаются `source='manual'`. `sendSticker` и отправка
  стикеров в Telegram из чата не выполняются; `file_id` остаётся серверным.
- **Иллюстрации:** по `timestamp_seconds` из `chapter_moments` (с учётом `version_id`);
  `broadcast_illustrations` и `chapter_illustrations` — legacy.
- **Presence:** heartbeat 10 с, активное окно 30 с; views уникальны по
  broadcast/user/kind; удаление — status 404 → плеер очищается.
- **Прогресс:** `broadcast_progress` PK(user,broadcast), GREATEST + OR completed;
  локально — отдельный ключ, не смешивается с главой.
- **Replay-пины:** `broadcast_pin_events` (`id`, `broadcast_id`, `message_id`, `action` pin/unpin, `actor_user_id`, `created_at`) хранит журнал смен пина. В replay pinned-сообщение выбирается по последнему видимому на program time событию, затем проверяется, что сообщение не удалено; live/актуальное состояние — по-прежнему `broadcasts.pinned_message_id`. При отсутствии событий работает legacy fallback по текущему пину.
- **Программа legacy:** миграция 0079 восстанавливает item/segments у старых эфиров без сегментов; закрытые официальные сегменты считаются по elapsed и cumulative item durations; host-эфиры без сегментов не фабрикуются.
- **История replay:** одна локальная запись `history` на трансляцию (канонический id `broadcast:<id>`, склейка по `broadcastId` независимо от перехода между items и 30-минутного окна). `endPositionSeconds` хранит program time, `broadcastDurationSeconds` — полную длительность программы, `broadcastItemId`/`broadcastItemTitle` — последний item; в `/history` ссылки и «Продолжить» ведут на `/broadcasts/[id]?t=<program time>` (completed → `t=0`).
- **Закладки, моменты и маркеры:** `bookmarks.broadcast_item_id` (nullable) привязывает закладку к item плейлиста; версия и локальный audio-offset остаются в `versionId`/`timestampSeconds`. Старые закладки без `broadcastItemId` подбираются по `chapterId + versionId`. Host-закладки показываются для всех items программы: панель (`displayedBookmarks`) обогащена `chapterTitle` и сортируется по program time, а слушатель получает их через `hostBookmarksByItem` из state/host API. `getBroadcastMoments` собирает `BroadcastProgramMoment[]` по всем items (`itemId`, `itemIndex`, `itemTitle`, `volumeTitle`, `chapterId`, `versionId`, локальный `showAtSeconds`, `programTimeSeconds`, `caption`); `getBroadcastIllustrations` остаётся источником картинок. Чистый `buildBroadcastProgressMarkers` сопоставляет локальные моменты и закладки с program time через `getBroadcastProgramBarRuns` (учитывает повторы item, несколько сегментов, rate и диапазоны закладок) и отдаёт маркеры `bookmark | moment | illustration` с главой, подписью и reached/revealed-состоянием. Маркеры и моменты реактивно пересчитываются из state poll и host-ответа после add/remove/reorder без перезагрузки. Для маркеров spoiler-видимость считается по program time; полная иллюстрация и caption по-прежнему раскрываются по локальному времени item (`isBroadcastIllustrationRevealed`, с учётом сегментов и rate), а подпись в tooltip/Stage не показывается до reached.
- **Офлайн replay:** Dexie v10 `broadcastReplays` хранит снимок meta/state, items, segments, чат, pinned, revision, audioFiles; `downloads` получает отдельную строку `kind: 'broadcast-replay'` с синтетическим ключом `broadcast-replay:<id>`, прогрессом по `completedAudioKeys` и `stale`. Уникальные аудио программы качаются в OPFS; при подтверждённой сервером смене revision запись помечается stale без автоудаления; офлайн страница поднимает state/chat из снимка и играет сегменты по решению `buildBroadcastReplayTimeline`.

## 5. Пользовательские данные и подписка

1. **Прогресс.** PK(user, chapter, version); сервер принимает 0..86 400;
   GREATEST; completed sticky.
2. **Лайки.** PK(user, volume) / (user, chapter, version); like — DO NOTHING;
   unlike — delete.
3. **Закладки.** UUID; timestamp 0..86 400; end > start; note ≤500; владелец.
4. **Гость.** Сервер 401; данные только в Dexie; аналитика с NULL.
5. **Guest→account.** Новый аккаунт — авто; существующий — consent; отказ
   удаляет локальные данные/очередь; смена аккаунта очищает.
6. **Сессия прослушивания.** 1..300 с; startedAt −30 дней/+5 минут; проверка
   главы; book/volume подставляются.
7. **Дневная статистика.** UTC-дата; sessions_count +1; totalSeconds сумма;
   идемпотентный ID; user FK SET NULL (статистика сохраняется).
8. **Роль.** user/admin/author; author — `include_in_stats=false`.
9. **Подписка.**
   `active = !blocked && !revoked && (lifetime || manual_expires_at > now ||
telegram.active || discord.active)`.
   - Источники: Telegram-группа / Discord-роль; ошибка проверки не сбрасывает
     active.
   - Ручная: 7 ₽/день по умолчанию; floor(amount/price); продление от
     max(now, expiry); лимиты 36 500 дней/1 000 000 ₽.
   - Новый пользователь: при включённом `auto_grant_new_users` получает
     `auto_grant_days` дней (1–36 500) после регистрации.
   - Revoke/restore замораживает/возвращает остаток; block удаляет сессии.
   - Цена: `subscription_settings` после первого изменения; scope all
     пересчитывает остаток; lifetime не меняется; notices.
   - Донат: `donation_ledger` неизменяем, idempotency unique, user SET NULL.
   - Истёкшая подписка: `expiredAt` — время окончания; если запись уже
     очищена, используется последняя дата из `subscription_events`; Premium
     показывает дату/время и нехватку доната до дневной цены.
   - Баланс: донаты минус ручные amount-гранты и `balance_charge`.
     Доступный баланс превращается в целые дни вперёд от текущего момента
     по текущей цене; старый срок и простой не оплачиваются. Остаток меньше
     дня сохраняется. При блокировке/отзыве списаний нет, баланс сохраняется.
     Пакет дней — одно событие `balance_charge`. Конвертацию запускает
     POST-action `?/processBalance` после открытия `/subscription`; GET-load
     и hover-предзагрузка списаний не делают.
10. **Удаление аккаунта.** Удаляет user/сессии, обнуляет ссылки админа,
    обезличивает аналитику/донаты; активная Boosty-подписка может восстановиться
    после повторного входа.
11. **Уведомления о новых главах.** При первой публикации главы (и при первой
    публикации тома для уже published глав) каждому пользователю с включённым
    `chapter_notifications` создаётся одна запись `new_chapter`; повторная
    публикация не дублирует (unique user+kind+chapter и dedupe_key).
    Вкладка «Обновления» показывает `new_chapter`, вкладка «Важное» — подвкладки
    «Платежи» (`payment`) и «Системное» (`system`); важные отправляются вручную
    из `/admin/notifications` (шаблоны примеров там же). `/notifications` —
    вкладки со счётчиками только непрочитанных, select «Новое/Прочитанные», пагинация, чекбоксы,
    массовые read/delete; «Прочитать выбранные» работает только с выбранными id и
    недоступна без выбора, «Прочитать все» — явный `all` в меню; `/api/notifications/read`
    принимает строго `{ids}` или `{all:true}` (пустой запрос → 400), «К настройкам» →
    `/settings?section=notifications`; bell badge в навигации. Категории можно
    выключить в настройках: `chapter_notifications` (новые главы),
    `proposal_notifications` (мои предложения), раздельные
    `broadcast_official_notifications` и `broadcast_community_notifications`
    (трансляции), `payment_notifications`, `system_notifications`. Отдельный
    свитчер `subscription_expiry_notifications` (default true) включает автонапоминания
    об истечении Premium: `payment`-уведомление за 3 дня до
    `subscriptions.manual_expires_at` и второе после истечения (окно догона 7
    дней), dedupe `subscription-expiry:<before|after>:<expiresAt ms>`; фоновая
    `notifySubscriptionExpiry` вызывается из тика воркера. Активные
    Boosty-источники, blocked/revoked/lifetime пропускаются. Каналы:
    account-wide категории (все, кроме Push) синхронизируются между устройствами
    через общий preferences sync; `telegram_notifications` + `telegram_quiet` —
    бот и `disable_notification`. Web Push per-device: включение — это подписка
    браузера, silent-режим — `push_subscriptions.quiet` (Urgency low). Системные
    уведомления также приходят после действий админа с пользователем, мута в чате
    трансляции и смены позиции в топ-10 донаторов, слушателей и серий; Telegram шлёт фото-карточку (кэш
    file_id) и inline-кнопки: «Открыть уведомление» всегда ведёт на
    `/notifications` и включается отдельно для основного и RU-зеркала; для новой
    главы есть отдельные кнопки «Слушать» для обоих зеркал (`?ch=` запускает
    главу). Каждая из четырёх кнопок включается независимо в
    `/admin/notifications` → «Кнопки Telegram». Push несёт иконку главы, счётчики обновляются по SW-сообщению и
    фоновым polling без перезагрузки. Устройство для счётчика — стабильный
    `deviceKey` браузера; новая push-подписка того же browser-а заменяет старые,
    а не увеличивает число устройств. Отдельной фоновой синхронизации нет.
    Удаление рассылки в админке удаляет уведомления, отменяет ещё не отправленные
    Telegram-доставки и best-effort удаляет уже отправленные сообщения по
    `telegram_deliveries.telegram_message_id` (0077; старые сообщения и 4xx кроме 429
    пропускаются, ошибка Telegram не откатывает удаление уведомлений).
12. **Точная перемотка.** На обычной seek-шкале вертикальный drag вверх >14 px
    включает zoom (до ×16); горизонтальный drag делится на zoom и показывает
    время, название момента и масштаб; обычный drag и мобильный drawer
    продолжают работать. На шкале только моменты (`chapter_moments`, включая
    иллюстрации) и закладки; отдельного дублирующего слоя таймкодов нет.
13. **Most Replayed.** Только для обычной главы (не live/replay): плеер над
    таймлайном показывает тепловую волну 100 сегментов. Прослушанные отрезки
    (с учётом повторов в 2–3 раза и boost перемоток назад) агрегируются в
    `listening_heatmap_buckets` по chapter+version; min-max нормализация в
    0..1; при <5 сессий с позиционными данными график не отдаётся. Пик при
    score ≥0.85 подписывается «Самый прослушиваемый момент» в hover-тултипе.
    В покое волна скрыта — видна только при наведении на таймлайн; тултип
    рендерится top-layer popover (Safari-safe).

## 6. Состояния

### Загрузка

```text
queued → downloading → downloaded
   └────────┴──────────→ error
```

Одна загрузка; partial удаляется; OPFS-имя кодируется; отмена/удаление чистят
OPFS/cache.

### Плеер

`idle → loading → playing ⇄ paused → ended`; error с retry до 3. Sleep
проверяется до repeat; ended → completed → sleep → repeat one → auto/next/pause.
Для broadcast: live/replay, отдельный прогресс.

### Синхронизация

`local mutation → Dexie → syncQueue → POST /api/user/sync`; owner-фильтр;
replace только same owner без pending. Broadcast progress — отдельный сервис.

### Подписка

`none → manual/boosty/both/lifetime → revoked/blocked → restore/unblock`.
Blocked удаляет сессии; revoked сохраняет остаток.

## 7. Бизнес-правила

1. Лайки — только авторизованным; гость видит модалку.
2. Прослушивание/скачивание/закладки — гостю локально.
3. История очищается на сервере (`/api/user/progress/clear`) и локально.
4. Completion modal — когда последняя глава тома завершилась в сессии; не
   повторяется для тома.
5. Комментарии глав — Telegram-виджет; чат трансляций — своя таблица.
6. Админка — admin и author равноправны: контент, сайт, медиа, трансляции,
   аналитика, подписки, пользователи, блокировки, цена, массовые рассылки и
   управление ролями доступны обеим ролям (`requireAdmin`/`requireFullAdmin`).
7. Аудио публично, без подписанных URL/DRM.
8. Подписка не блокирует книги; только трансляции/чат/закрытое сообщество.
9. Umami опционален.
10. Каталог — sort_order/title; поиск клиентский.
11. Главная — sort_order/title; видео opt-in.
12. Том — главы по chapter_number (только published), иллюстрации по sort_order.
    Лайки и часы статистики отображаются с точностью до одного знака (ru-RU).
13. Версия — отдельные прогресс/лайки/закладки.
14. Сайт — about/support/community из БД; дефолты; sanitize URL; соцсети/
    разработчики/переводчики/реквизиты.
15. Медиа — proxy или direct; зеркала конфигурируемы; auto RU на RU-домене.
16. Feedback — 302 на сохранённый URL (http/https/tg).

## 8. Чего в проекте нет

- Нет встроенной оплаты/эквайринга: Boosty снаружи, приложение проверяет
  Telegram/Discord-результат.
- Нет плейлистов, рейтингов, просмотров глав.
- Нет таблицы комментариев глав (Telegram-виджет); чат есть только у трансляций.
- Нет отдельного API закладок/прогресса: всё через `POST /api/user/sync`
  (кроме clear).
- Нет транскодинга аудио.
- Нет полноценной i18n: строки русские, словарь частичный.
- Нет серверного поиска/пагинации каталога.
- Нет UI repeat/shuffle/queue и мобильной громкости.
- Нет push/background sync.
- Нет загрузки обложек в OPFS (только аудио).

## 9. Пограничные случаи

- `broadcast_illustrations` и `chapter_illustrations` — legacy; данные перенесены в
  `chapter_moments` (с сохранением UUID).
- `chapters.published=false` скрывает главу из API/SSR, но она доступна
  админке и broadcast-админке.
- `volumes.published=false` скрывает том (и его главы/иллюстрации) из
  каталога, публичных API/SSR, sitemap и офлайн-манифеста; admin/author видят
  черновик и открывают прямой URL, для остальных это 404 (включая
  `/api/chapters/[id]/illustrations`, клипы, таймкоды, статистику тома и
  публичные закладки).
- `broadcastKind` вычисляется лениво; `startedAt + duration` определяет live.
  GET-load админки статусы не синхронизирует: переходы выполняет явный
  action/батч `syncDueBroadcasts()`. Просмотр клипа пишется POST-beacon'ом
  после показа (`ClipViews`), не в GET-load.
- Replay доступен только при `saveRecording && publishedAt`; иначе 404.
- `buildDailyStatId` — 34 символа для default, 42 для именованной;
  nullable в UNIQUE не конфликтуют.
- Вставка закладки с чужим id перегенерирует id на сервере
  (`resolveBookmarkId`), sync не падает.
- `versionId` серверной версии `chapterId:versionId`; локальный ключ
  `chapterId::versionId`; broadcast — `broadcast-progress:<id>`.
- OPFS-имя версии кодируется; default сохраняет обратную совместимость.
