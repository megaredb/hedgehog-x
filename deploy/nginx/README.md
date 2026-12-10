# Edge nginx

Рабочая копия `/home/deployer/hedgehog-deploy/nginx/nginx.conf` на сервере
(монтируется в контейнер `hedgehog-deploy-nginx-1` как
`/etc/nginx/nginx.conf`).

## Хосты

| Server block | Upstream | TLS |
|---|---|---|
| `dev.hedgehog-inc.one` (:80) | `hedgehog-frontend-svelte-dev:3000` | Cloudflare → origin HTTP |
| `test.hedgehog-inc.one` (:80, Basic Auth) | `hedgehog-frontend-svelte-test:3000` | Cloudflare → origin HTTP |
| `ru.dev.hedgehog-inc.one` (:443) | `hedgehog-frontend-svelte-dev:3000` | Let's Encrypt `dev-test-edge` |
| `ru.test.hedgehog-inc.one` (:443, Basic Auth) | `hedgehog-frontend-svelte-test:3000` | Let's Encrypt `dev-test-edge` |
| `ru-dev-files.hedgehog-inc.one` (:443) | `https://dev-files.hedgehog-inc.one` | Let's Encrypt `dev-test-edge` |
| `ru-test-files.hedgehog-inc.one` (:443) | `https://test-files.hedgehog-inc.one` | Let's Encrypt `dev-test-edge` |

Существующие блоки `ru.hedgehog-inc.one` / `ru-files.hedgehog-inc.one`
относятся к продакшену и не меняются.

## TLS

- `dev-test-edge` — один SAN-сертификат на четыре `ru.*` хоста,
  продление автоматическое (certbot renew каждые 12 ч).
- Для Cloudflare-origin (`dev`, `test`) пока используется Flexible
  (nginx слушает 80). Переход на Full (strict) требует Cloudflare Origin CA
  сертификата.

## Basic Auth

`/var/www/certbot/.htpasswd` (внутри контейнера) — логин `hedgehog`.
Защищены только HTML-хосты `test`/`ru.test`; файловые зеркала открыты,
иначе медиа не загрузится из браузера.

## Применение

```bash
scp deploy/nginx/nginx.conf deployer@host:/home/deployer/hedgehog-deploy/nginx/nginx.conf
ssh deployer@host 'docker exec hedgehog-deploy-nginx-1 nginx -t \
  && docker exec hedgehog-deploy-nginx-1 nginx -s reload'
```

Перед заменой делать бэкап: в каталоге уже лежат `nginx.conf.bak.*`.
