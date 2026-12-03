# Dev deployment

Изолированный dev-стек для `dev.hedgehog-inc.one`.

- App: `hedgehog-x-dev-app`
- DB: `hedgehog-x-dev-db`
- External network: `hedgehog-deploy_default`
- Nginx уже проксирует `dev.hedgehog-inc.one` на алиас
  `hedgehog-frontend-svelte-dev:3000`.

Секреты и `.env` создаются только на сервере, не коммитятся.

## Первичная настройка на сервере

```bash
mkdir -p /home/deployer/hedgehog-x-dev
cd /home/deployer/hedgehog-x-dev
# создать .env по примеру env.example, заполнить значения
docker compose pull app
docker compose up -d app
```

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
