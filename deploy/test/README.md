# Test deployment

Изолированный test-стек для `test.hedgehog-inc.one` и `ru.test.hedgehog-inc.one`.

- App: `hedgehog-x-test-app` (alias в сети `hedgehog-deploy_default`:
  `hedgehog-frontend-svelte-test:3000`)
- DB: `hedgehog-x-test-db` (volume `hedgehog-x-test_db_data`)
- Проект compose: `/home/deployer/hedgehog-x-test`
- Образ: `ghcr.io/megaredb/hedgehog-x:test`, собирается workflow `Deploy test`
  из ветки `test-env` (или `test`)

Nginx проксирует оба публичных хоста на alias
`hedgehog-frontend-svelte-test:3000`. `ru.test` — прямой DNS-only хост с
Let's Encrypt сертификатом, `test` — через Cloudflare (proxied).

## Первичная настройка на сервере

```bash
mkdir -p /home/deployer/hedgehog-x-test
cd /home/deployer/hedgehog-x-test
# .env по образцу env.example (секреты только на сервере)
docker compose pull app
docker compose up -d --wait app
```

Миграции применяются автоматически entrypoint-скриптом
(`scripts/migrate.mjs`).

## Проверка

```bash
docker compose ps
docker compose exec -T app \
  node -e "fetch('http://127.0.0.1:3000/health').then(r => process.exit(r.ok ? 0 : 1))"
docker exec hedgehog-deploy-nginx-1 \
  sh -c 'getent hosts hedgehog-frontend-svelte-test'
```

## Особенности

- `ORIGIN` не задаётся: origin берётся из запроса
  (`PROTOCOL_HEADER=x-forwarded-proto`, `HOST_HEADER=host`), иначе один из
  двух хостов получил бы неправильный канонический URL.
- OAuth-провайдеры для test не настроены: вход через Telegram/Discord на
  тестовой паре не работает, пока не добавлены callback-URL и ключи.
- Тестовый контент и R2-бакет `test-hedgehog-files` отдельные от dev.
