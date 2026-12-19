# Развёртывание на Dokploy / Coolify

Единый параметризованный стек `deploy/paas/compose.yaml` рассчитан на три независимых Compose-проекта: **dev**, **test** (открытое тестирование) и **prod**.

## Таблица доменов и изоляции сессий

| Среда | Основной                | RU-зеркало                 | Файлы (R2)                    | RU-прокси файлов                 | `BETTER_AUTH_COOKIE_PREFIX` | `DISALLOW_INDEXING` |
| ----- | ----------------------- | -------------------------- | ----------------------------- | -------------------------------- | --------------------------- | ------------------- |
| dev   | `dev.hedgehog-inc.one`  | `ru-dev.hedgehog-inc.one`  | `dev-files.hedgehog-inc.one`  | `ru-dev-files.hedgehog-inc.one`  | `hedgehog-dev`              | `true`              |
| test  | `test.hedgehog-inc.one` | `ru-test.hedgehog-inc.one` | `test-files.hedgehog-inc.one` | `ru-test-files.hedgehog-inc.one` | `hedgehog-test`             | `true`              |
| prod  | `hedgehog-inc.one`      | `ru.hedgehog-inc.one`      | `files.hedgehog-inc.one`      | `ru-files.hedgehog-inc.one`      | `hedgehog`                  | `false`             |

- Во всех средах `BETTER_AUTH_COOKIE_DOMAIN=.hedgehog-inc.one` — общий токен работает между парой Main ↔ RU, а уникальный `BETTER_AUTH_COOKIE_PREFIX` гарантирует, что вход в dev/test не перезаписывает prod-сессию (и наоборот).
- На одноуровневых доменах (`ru-dev`, `ru-test`, `ru-dev-files`, `ru-test-files`, `ru-umami`) достаточно одного wildcard-сертификата `*.hedgehog-inc.one`. Для зеркала Umami задайте `PUBLIC_UMAMI_HOST_RU` (поддерживается и `ru-umami.*`, и `ru.umami.*`).

## Настройка в Dokploy / Coolify

1. Создайте Docker Compose сервис из репозитория, указав Compose Path = `deploy/paas/compose.yaml` и нужную ветку (`dev` / `test` / `main`).
2. Скопируйте переменные из соответствующего `.env.*.example`.
3. В разделе Domains привяжите:
   - `APP_HOST` и `APP_HOST_RU` → сервис `app`, порт `3000` (HTTPS / Let's Encrypt).
   - `RU_FILES_HOST` → сервис `files-proxy`, порт `8080` (HTTPS / Let's Encrypt).
   - `PRIMARY_FILES_HOST` остаётся Custom Domain в Cloudflare R2.
4. (Опционально) Укажите `DOKPLOY_WEBHOOK_DEV` / `DOKPLOY_WEBHOOK_TEST` / `DOKPLOY_WEBHOOK_PROD` в GitHub Secrets или Variables: после сборки и публикации образа в GHCR workflow отправит POST-запрос без использования SSH.
