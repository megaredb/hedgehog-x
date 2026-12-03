# Dev deployment

Изолированный dev-стек для `dev.hedgehog-inc.one`.

- App: `hedgehog-x-dev-app`
- DB: `hedgehog-x-dev-db`
- External network: `hedgehog-deploy_default`
- Nginx уже проксирует `dev.hedgehog-inc.one` на алиас
  `hedgehog-frontend-svelte-dev:3000`. В dev-блоке nginx увеличены
  `proxy_buffer_size/proxy_buffers/proxy_busy_buffers_size`; для OAuth
  обязателен `X-Forwarded-Proto: https`.
- База адресуется как `hedgehog-x-dev-db`, а не `db`: приложение дополнительно
  подключено к старой сети `hedgehog-deploy_default`, где уже есть сервис `db`.

Секреты и `.env` создаются только на сервере, не коммитятся.

## Первичная настройка на сервере

```bash
mkdir -p /home/deployer/hedgehog-x-dev
cd /home/deployer/hedgehog-x-dev
# создать .env по примеру env.example, заполнить значения
docker compose pull app
docker compose up -d app
```

## Ограничения

Без `TELEGRAM_OIDC_*` / `DISCORD_*` вход через OAuth на dev-сайте не
заработает. Без `R2_*` загрузки медиа запрещены; чтение существующего контента
работает.

## Проверка

```bash
docker compose ps
docker compose exec -T app \
  node -e "fetch('http://127.0.0.1:3000/health').then(r => process.exit(r.ok ? 0 : 1))"
curl -sS -H 'Host: dev.hedgehog-inc.one' http://127.0.0.1/health
```

## Откат

```bash
docker compose down
docker compose rm -f app
```

Старые контейнеры `hedgehog-deploy-*` не затрагиваются.
