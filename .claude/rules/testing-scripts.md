---
paths:
  - "tests/**"
  - "scripts/**"
  - "eslint/**"
  - "eslint.config.mjs"
  - "eslint-suppressions.json"
  - "aliases.mjs"
  - "package.json"
  - "playwright*.config.ts"
  - "vitest.config.mts"
  - "src/main/core/profile.ts"
  - "src/main/system/{test-windows,sandbox-service}.ts"
---

# Тести, скрипти, лінт

Команди запуску й заборони (`npm test -- <файл>`, не `npx vitest`; `VAULT_NO_NOTIFY` не для `npm test`; `MSYS_NO_PATHCONV=1` для snap з Git Bash) — у корені `CLAUDE.md`.

## Запуск Vault зі скриптів і тестів

- **Тестовий режим (пісочниця)** — профіль задається аргументом процесу (`--vault-sandbox`, `--vault-sandbox-reset`, `main/core/profile.ts`), а не налаштуванням. Дані — `<userData>-sandbox`; видаляти папку можна лише за наявності маркера `vault-sandbox.json`. У пісочниці не викликаються autostart, updater і автобекап. У dev перемикання кнопкою працює через скрипт `scripts/electron-vite.mjs` (`scripts/dev-relaunch.mjs`): електрон-вайт володіє процесом Electron, тож `app.relaunch()` лишив би нову копію без dev-сервера; застосунок пише прапорці наступного запуску у файл зі змінної `VAULT_DEV_RELAUNCH_FILE` і виходить з кодом 75, скрипт запускає electron-vite знову (перевірено наскрізно: вхід, набір, вихід). Без скрипта (прямий `electron-vite dev`) перемикання вимкнене, тоді `npm run dev -- -- --vault-sandbox`. Скриншоти — `SNAP_SANDBOX=1` для `scripts/snap.mjs`; e2e — `launchVault({ userData, args })` у `tests/e2e/fixtures.ts` (Playwright на Windows запускає Electron через cmd.exe — шлях до electron.exe брати через `require('electron')`).
- **Вікна автоматичних прогонів не показуються** (користувач просить не миготіти перед екраном): з `VAULT_NO_NOTIFY=1` незапакований застосунок тримає вікна за межами екранів, без таскбара й фокуса (`main/system/test-windows.ts`). Будь-який новий скрипт чи тест, що запускає Vault, ставить цю змінну; подивитися прогон — `VAULT_SHOW_WINDOWS=1`. Буфер обміну й значки в треї в прогонів спільні з користувачем.
- **Автоматичні прогони нічого не відкривають поза застосунком** (аудит відкрив `chrome://extensions` у справжньому Chrome користувача): за тієї самої умови, що й приховані вікна, браузер, Провідник, редактор, термінал і Chrome для розширення мовчать — лише подія `app` `vault:outside` (дія, ціль), її слухають e2e. Усе назовні в main — лише через порт `Outside` (`core/outside.ts`, реалізація `system/outside.ts`, передає контейнер); прямий `shell` з `electron` деінде падає в `tests/unit/outside.test.ts`.
- **Будь-який новий автозапуск Vault** (скрипт, тест) ставить `VAULT_FAKE_LINK_META: '1'` поруч із `VAULT_NO_NOTIFY`: інакше закладки тестових даних ходитимуть у реальну мережу (`link-meta`; працює лише в незапакованій збірці).
- **`VAULT_NO_NOTIFY=1` — лише для e2e і скриншотів:** з ним `npm test` падає на тесті сповіщень. Тести не зашивають число міграцій (брати з журналу).

## e2e і unit

- **e2e:** один застосунок на воркер, спільний для всіх спеків файла й сусідніх файлів — не розраховувати на нульові лічильники (запити ШІ) і порожні дні (в місяці подія йде під «ще N» залежно від пори доби). Падіння за ~10 мс — збій запуску Electron, перезапустити один раз. Автоматичні прогони ставлять `VAULT_NO_NOTIFY=1` (інакше тестові дані показували системні сповіщення), незапакований запуск не показує тост про зайнятий Ctrl+Shift+Space. Корінь Radix `ToggleGroup` має роль `toolbar` (не `group`), пункти `type="multiple"` — кнопки з `aria-pressed`. Після «Зберегти» у шторці дочекатися `data-detail-mode="view"` і лише потім тиснути Esc, інакше з’являється «Зберегти зміни?».
- **Розмір вікна в e2e — лише `resizeWindow` з `fixtures.ts`, ніколи `win.setViewportSize`:** в Electron емульований розмір лишається на спільному вікні до кінця прогону, і пізніші тести не можуть його звузити (page-scroll падав лише в повному прогоні).
- Поза діапазоном значення в числове поле потрапляє лише вставкою — в e2e це імітується так: нативний setter `value` + `new InputEvent('input', { inputType: 'insertFromPaste' })`.
- Знайдений, але не виправлений баг фіксується тестом з `it.fails` / `test.fail(!process.env.SHOW_BUGS, …)`; виправив — зніми позначку.

## Лінт і перенесення

- **Lint без кешу:** `lint` і `lint:arch` не мають `--cache`: правило `vault-ui/component-folder` залежить від сусідніх файлів (історія, `index.ts`), а кеш ESLint ключується лише вмістом одного файлу і віддавав застарілі помилки.
- **Архітектурні перевірки** (`npm run lint:arch`, входить у `build` і `lint`): правила шарів і розміру файлу з `eslint/layout.mjs`, список старих порушень — `eslint-suppressions.json` (лише зменшується: `npm run lint:arch -- --prune-suppressions`). Перенесення файлів — `npm run move -- [--dry-run] <звідки> <куди>` (переписує імпорти, тести, конфіги; для тестів із рядками-фікстурами `'src/…'` — коментар `move.mjs: keep-paths`). Аліаси — в одному місці `aliases.mjs`. `components/ui` (shadcn) виключений із правил типу повернення/`prop-types`/`only-export-components`/`purity`.

## Візуальні регресії

- `tests/visual` ловить лише **зміни** проти еталона, а не помилки: нові екрани все одно дивитись очима. Еталон і перевірка — на тих самих даних із замороженим годинником сторінки; час main-процесу й лічильники репозиторію маскуються. Стан інтерфейсу скидається в `addInitScript` (очищення зі старої сторінки програвало гонку зі стором).

## Набори тестових даних

- «Тестовий режим» має набори: порожня, звичайна, усі стани, багато. З dev: `npm run dev -- -- --vault-sandbox --vault-sandbox-reset --vault-sandbox-seed=many` (`states`, `demo`; без `seed` — порожня). Скриншоти: `SNAP_SANDBOX=1 SNAP_SET=many node scripts/snap.mjs <dir> /…`. UI-правки дивитись на «Усі стани» й «Багато».
- `src/main/services/seed/{sparse,extreme*,png}.ts` читає ще й Node напряму (`scripts/fixtures.mjs`): у них лише `import type`, значення приходять через контекст. Нова сутність чи блок — додати в набори.
