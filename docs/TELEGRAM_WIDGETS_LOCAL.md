# Локальный тест Telegram HTML-виджетов

Ветка `feature/telegram-widgets-local` создана от `dev` и содержит перенесённый
из `feature/telegram-widgets` API `GET /api/bot/widgets` (Bearer
`WIDGETS_API_TOKEN`). Ничего в dev/test не деплоится.

## Проверить, разрешил ли Telegram виджеты

`sendWidget` вызывается напрямую из локальной машины и не требует веб-сервера,
туннеля или изменения webhook:

```bash
node --env-file=.env scripts/telegram-widget-smoke.mjs --chat-id <ваш chat_id>
```

chat_id можно взять из `data/widgets.sqlite3` старого widget-бота или указать в
`WIDGETS_TEST_CHAT_ID`. Для собственного HTML используйте `--html-file <path>`.
Ответ `ok: true` означает, что Telegram принял виджет. Если приходит
`INPUT_MEDIA_WIDGET_NOT_ALLOWED`, доступ к виджетам для обычных ботов всё ещё
закрыт на стороне Telegram — это не ошибка кода, попробуйте позже.

## Локальный API данных для виджета

После локального запуска сайта (`pnpm dev` / `pnpm preview`) доступен
`GET /api/bot/widgets?telegram_id=<id>` с заголовком
`Authorization: Bearer <WIDGETS_API_TOKEN>`. Без токена — 401, для неизвестного
telegram_id — 404. Для полного сценария бот должен быть направлен на локальный
`SITE_API_URL` (HTTPS), а не на dev-стенд.

Документация Bot API: https://core.telegram.org/bots/widgets
