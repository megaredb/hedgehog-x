# Сосуществование со старым сайтом (Nuxt + Go)

Стек `deploy/legacy/` позволяет временно держать старую версию (`megaredb/hedgehog-frontend`, `megaredb/hedgehog-backend`, PostgreSQL 17) на отдельном поддомене (например, `old.hedgehog-inc.one`) во время миграции на `hedgehog-x` через Dokploy / Coolify.

## Запуск

1. Заведите отдельный Compose-сервис в Dokploy / Coolify с Compose Path = `deploy/legacy/compose.yaml`.
2. Привяжите домен `old.hedgehog-inc.one` к сервису `edge` на порт `8080`.
3. Скопируйте данные PostgreSQL 17 в том `legacy_pgdata` (если требуется сохранение старых данных) и заполните переменные из `.env.example`.
4. Прокси `edge` автоматически выставляет заголовок `X-Robots-Tag: noindex, nofollow`, чтобы старый сайт не мешал индексации нового `prod`.
