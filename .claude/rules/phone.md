---
paths:
  - 'cloud/**'
  - 'src/mobile/**'
  - 'src/main/services/phone/**'
  - 'src/shared/domain/phone/**'
  - 'src/shared/api/phone.ts'
  - 'scripts/phone-setup.mjs'
  - 'src/renderer/src/domains/settings/components/phone-section/**'
---

# Телефон (PWA + зашифрована копія в Cloudflare)

- **Копія:** лише через `PhoneSources`, переписування по полях і розбір zod-схемою; новий розділ — одразу в схему, збірник і `PHONE_SECTIONS`. Кожен рядок проходить `phoneSafe` (локальні проєкти приховані завжди, борги й фінплани — коли їх розділ вимкнено). Доступи, секрети, кошик і вкладення не потрапляють ніколи.
- **Ключі** — лише в secret-box і лише зашифровані; renderer отримує лише код підключення, копіювання — через `SecretClipboard`.
- **Стирання хмарної копії:** ключ власника лишається, доки стирання не вдалося (інакше копію вже не стерти).
- **Мережа** — лише через порт `PhoneFetch` (у прогонах фейк, у «Тестовому режимі» вимкнено).
- **Worker** змінюється лише адитивно (нова міграція, нові маршрути; версія протоколу є в кодах).
- **PWA:** суворий CSP без inline-стилів, тому без sonner і діалогів Radix, zod — `jitless`. Cloudflare перенаправляє `/index.html` на `/` (service worker кешує `/`); перезбірка `pwa-dist` під запущеним `wrangler dev` дає 404 до перезапуску.
- **Тести Worker:** `tests/unit/support/fake-d1.ts` і `support/phone.ts`.
