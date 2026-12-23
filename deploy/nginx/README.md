# Edge nginx

> **Legacy / вручную.** Этот каталог не разворачивается GitHub Actions и не
> входит в `deploy/paas/compose.yaml`; для новых окружений используйте
> `deploy/paas/files-proxy.nginx.conf.template`. Правки ниже применяются только
> вручную по инструкции «Применение».
>
> Устаревшие `location /api/v2/` и `/back-api/` удалены: отдельного
> Go-бэкенда (`hedgehog-backend*:8081`) в hedgehog-x нет — единое приложение
> на `:3000` само отдаёт `/api/*`. Не возвращайте проксирование на второй
> backend. Конфиг не применять к новому prod (там `deploy/paas/compose.yaml`
> и Traefik); блоки `ru.hedgehog-inc.one` / `ru-files.hedgehog-inc.one` —
> историческая копия старого edge-сервера.

Рабочая копия `/home/deployer/hedgehog-deploy/nginx/nginx.conf` на сервере
(монтируется в контейнер `hedgehog-deploy-nginx-1` как
`/etc/nginx/nginx.conf`).

## Хосты

| Server block                            | Upstream                              | TLS                           |
| --------------------------------------- | ------------------------------------- | ----------------------------- |
| `dev.hedgehog-inc.one` (:80)            | `hedgehog-frontend-svelte-dev:3000`   | Cloudflare → origin HTTP      |
| `test.hedgehog-inc.one` (:80)           | `hedgehog-frontend-svelte-test:3000`  | Cloudflare → origin HTTP      |
| `ru.dev.hedgehog-inc.one` (:443)        | `hedgehog-frontend-svelte-dev:3000`   | Let's Encrypt `dev-test-edge` |
| `ru.test.hedgehog-inc.one` (:443)       | `hedgehog-frontend-svelte-test:3000`  | Let's Encrypt `dev-test-edge` |
| `ru-dev-files.hedgehog-inc.one` (:443)  | `https://dev-files.hedgehog-inc.one`  | Let's Encrypt `dev-test-edge` |
| `ru-test-files.hedgehog-inc.one` (:443) | `https://test-files.hedgehog-inc.one` | Let's Encrypt `dev-test-edge` |

Существующие блоки `ru.hedgehog-inc.one` / `ru-files.hedgehog-inc.one`
относятся к продакшену и не меняются.

## TLS

- `dev-test-edge` — один SAN-сертификат на четыре `ru.*` хоста,
  продление автоматическое (certbot renew каждые 12 ч).
- Для Cloudflare-origin (`dev`, `test`) пока используется Flexible
  (nginx слушает 80). Переход на Full (strict) требует Cloudflare Origin CA
  сертификата.

## Доступ

`test` и `ru.test` открыты без Basic Auth: приложение само решает, что
показывать. Если понадобится закрыть стенд, достаточно добавить в оба блока

```nginx
auth_basic "Test environment";
auth_basic_user_file /var/www/certbot/.htpasswd;
```

## Применение

```bash
scp deploy/nginx/nginx.conf deployer@host:/home/deployer/hedgehog-deploy/nginx/nginx.conf
ssh deployer@host 'docker exec hedgehog-deploy-nginx-1 nginx -t \
  && docker exec hedgehog-deploy-nginx-1 nginx -s reload'
```

Перед заменой делать бэкап: в каталоге уже лежат `nginx.conf.bak.*`.
