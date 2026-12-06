# App store icons

Источники иконок приложения, предоставленные для PWA и витрин приложений.
Не редактировать вручную: производные иконки в `static/` пересобираются из
этих файлов.

| Платформа | Файл                                      | Назначение                          |
| --------- | ----------------------------------------- | ----------------------------------- |
| iOS       | `ios/1024.png`                            | мастер PWA/Apple-иконок (1024×1024) |
| Android   | `android/launchericon-512x512.png`        | мастер maskable-иконки (512×512)    |
| Windows   | `windows/Square150x150Logo.scale-100.png` | плитка Windows                      |

Полные наборы iOS/Android и выбранные Windows-плитки лежат рядом. Для
пересборки:

```bash
pnpm icons:generate
```

Скрипт обновляет:

- `static/pwa-64x64.png`, `static/pwa-192x192.png`, `static/pwa-512x512.png`;
- `static/apple-touch-icon-180x180.png`;
- `static/maskable-icon-512x512.png` (safe zone 400×400 из 512);
- `static/favicon.ico`, `static/favicon-16x16.png`, `static/favicon-32x32.png`;
- `static/mstile-150x150.png`.
