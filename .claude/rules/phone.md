---
paths:
  - 'cloud/**'
  - 'src/mobile/**'
  - 'src/main/services/phone/**'
  - 'src/shared/domain/phone/**'
  - 'src/shared/api/phone.ts'
  - 'scripts/build-phone.mjs'
  - 'src/renderer/src/domains/settings/components/phone-section/**'
---

# Телефон (PWA + зашифрована копія в Cloudflare)

- **Копія:** лише через `PhoneSources`, переписування по полях і розбір zod-схемою; новий розділ — одразу в схему, збірник і `PHONE_SECTIONS`. Кожен рядок проходить `phoneSafe` (локальні проєкти приховані завжди, борги й фінплани — коли їх розділ вимкнено). Доступи, секрети, кошик і вкладення не потрапляють ніколи.
- **Ключі** — лише в secret-box і лише зашифровані; renderer отримує лише код підключення, копіювання — через `SecretClipboard`.
- **Стирання хмарної копії:** ключ власника лишається, доки стирання не вдалося (інакше копію вже не стерти).
- **Мережа** — лише через порт `PhoneFetch` (у прогонах фейк, у «Тестовому режимі» вимкнено).
- **Worker** змінюється лише адитивно (нова міграція, нові маршрути; версія протоколу є в кодах).
- **PWA:** суворий CSP без inline-стилів, тому без sonner і діалогів Radix, zod — `jitless`. Tooltip shadcn під CSP працює (потрібен `TooltipProvider`); вигляд тримати як на десктопі — спільні компоненти, а не копії. Cloudflare перенаправляє `/index.html` на `/` (service worker кешує `/`); перезбірка `out/phone/pwa` під запущеним `wrangler dev` дає 404 до перезапуску.
- **Cloudflare з Vault** — лише через `services/phone/cloudflare/client.ts` і порт `CloudflareFetch`; змінювати й видаляти можна тільки назване в записі `phone.cloud`, кожен крок зберігає результат одразу, «готово» — лише коли Vault справді туди публікує. `WORKER_COMPATIBILITY_DATE` (`deploy.ts`) = `compatibility_date` у `wrangler.jsonc`. Зміна Worker чи PWA показує людям «Оновити сховище», тож Worker працює й зі старим застосунком на телефоні.
- **Тести Worker:** `tests/unit/support/fake-d1.ts` і `support/phone.ts`.
- **Додавання з телефона:** ввід телефона недовірений — лише схеми `ops*.ts` і шляхи створення модулів, ідемпотентність через таблицю `phone_inbox`; наявні записи не редагуються й не видаляються (рішення користувача), лише відмітки в прогонах. Нова операція = схема + `PHONE_OP_SECTION` + apply + форма в `model/forms` + тест.
- **Фільтри в PWA** — як на сторінці десктопу (`model/filters`); замість `ValueFilter`/`TagFilter` — `FilterPick`, натискання ≥ 44px.
- **Після оновлення Vault** сховище оновлюється саме збереженим токеном (`autoUpdateCloud`) і нічого не створює (`create: false`); нова автоматична дія в Cloudflare зберігає цю гарантію.
- **Автооновлення сховища** не ставить пакунок старішого Vault поверх новішого (`cloud.appVersion`).
