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
- **Автоматичні прогони нічого не відкривають поза застосунком** (аудит відкрив `chrome://extensions` у справжньому Chrome користувача): за умови `automatedRun()` (`system/test-windows.ts`: незапакована збірка + `VAULT_NO_NOTIFY=1`, навіть із `VAULT_SHOW_WINDOWS=1`), браузер, Провідник, редактор, термінал і Chrome для розширення мовчать — лише подія `app` `vault:outside` (дія, ціль), її слухають e2e. Усе назовні в main — лише через порт `Outside` (`core/outside.ts`, реалізація `system/outside.ts`, передає контейнер); прямий `shell` з `electron` деінде падає в `tests/unit/outside.test.ts`.
- **Нова картка налаштувань** (`settingsCards` домену) — додати її й у список у `tests/unit/domain-registry.test.ts` (він зашитий).
- **npm у прогонах не запускається:** `createNpmProbe` дає заглушку; стан задає `"vaultFakeNpm":"offline"|"clean"` у `package.json` тестового проєкту.
- **Нестабільні під навантаженням** (процесор зайнятий іншими прогонами): unit `backup-verify`/`backup-service` (таймаут 5 с) і e2e пінів (`collection-tiles` ★, `flows-data` «Закріплене») — повторити окремо у спокої.
- `scripts/snap.mjs` приймає `SNAP_HEIGHT` (висота вікна).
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

## Аудит відстані «підпис → значення»

- `node scripts/audit-label-gap.mjs <dir> [light|dark]` (після `npm run build`; з Git Bash — `MSYS_NO_PATHCONV=1`, інакше `AUDIT_ROUTES=/claude` стає шляхом Windows): набір «Усі стани», перші записи кожного списку в перегляді (рядок або картка, що відкриває запис) і перший запис кількох списків у правці (`AUDIT_EDIT`). Міряє за пікселями скриншота (PNG розбирається в сторінці через canvas): базова лінія підпису (останній щільний рядок чорнила, без виносних) → перший рядок чорнила вмісту (верх великих літер або край рамки чи заливки). Таблиця за групами «підпис → вміст» з мінімумом, медіаною, максимумом і найдальшим прикладом; ✗ — група перегляду далі ніж ±1 px від K (`AUDIT_K`, 12.8) чи S для заголовка `Section` (`AUDIT_S`, 17.6). `AUDIT_SHOTS=1` зберігає кожну виміряну ділянку, `AUDIT_HTML=1` кладе розмітку вмісту в JSON. Масштаб екрана впливає на округлення (на 125 % крок 0,8 px).

## Аудит зсувів при завантаженні (CLS)

- `node scripts/audit-cls.mjs <dir> [light|dark]` (після `npm run build`; з Git Bash — `MSYS_NO_PATHCONV=1`): у main кожен RPC тримається `AUDIT_DELAY` мс (обгортка `ipcMain._invokeHandlers`), кожен чанк — `AUDIT_CHUNK_DELAY` мс (`webRequest`), тож видно обидва скелетони; маршрути йдуть раундами (у кожному запуску — k-й маршрут кожного домену), щоб кожен зустрів свій чанк незавантаженим. Колонки: CLS (`layout-shift`), A / B — SKEL скелетона маршруту / скелетона сторінки (вертикальне перекриття кожної заглушки з тим, що її замінило, вагою частки вікна; `extra stubs` — заглушки, яким не знайшлося запису, не помилка). Exit 1 понад `AUDIT_MAX` (0,01). `AUDIT_SETS=empty,demo`, `AUDIT_ROUTES`, `AUDIT_OPEN=1` (запис поруч зі списком), `AUDIT_SHOTS=1` (знімки фаз), `AUDIT_VERBOSE=1` (що зсунулося, які заглушки не влучили). Повний прогін обох наборів з `AUDIT_OPEN=1` — ~35 хв, один набір і кілька маршрутів — хвилини. Розділи з `WARM_PATHS` (фінанси, клієнти, дошки) прогріваються в простої через 2 с після старту — їхній скелетон маршруту аудит зазвичай уже не застає. Рядки `?open` — синтетичний перехід `location.hash` без вводу: у справжньому кліку чи Enter зсув списку від панелі запису йде з `hadRecentInput` і в CLS не рахується (а дані локальні — панель приходить у ці 500 мс); ці рядки показують лише сам зсув панелі, не регресію.

## Візуальні регресії

- `tests/visual` ловить лише **зміни** проти еталона, а не помилки: нові екрани все одно дивитись очима. Еталон і перевірка — на тих самих даних із замороженим годинником сторінки; час main-процесу й лічильники репозиторію маскуються. Стан інтерфейсу скидається в `addInitScript` (очищення зі старої сторінки програвало гонку зі стором).

## Вбудовані значки сервісів

- `node scripts/build-brand-icons.mjs` читає `scripts/brand-domains.mjs` (slug Simple Icons → домени) і dev-залежність `simple-icons` (CC0) та пише `src/renderer/src/domains/bookmarks/model/brand-icons.generated.ts` (≤ ~250 КБ: у застосунок іде лише ця таблиця, а не пакет); виводить, чого в Simple Icons немає. `--check` падає, якщо файл застарів; те саме перевіряє `tests/unit/brand-icons.test.ts`. Файл `*.generated.ts` не форматується Prettier і виключений з правил розміру файлу. Новий сервіс — рядок у списку, перезапуск скрипта. Великі знаки (> 3 КБ) не додавати без потреби: файл росте.

## Іконка й знак застосунку

- Єдиний оригінал — `build/icon.svg` (темна плитка, лаймове кільце-лімб із розривом і замкова шпарина). `node scripts/build-app-icons.mjs` малює з нього `build/icon.{png,ico,icns}`, `resources/icon.png` (вікно, трей, сповіщення) і `extension/icons/*` (PNG малює сам Electron через `scripts/render-svg.mjs`, ICO/ICNS збирає скрипт). Той самий малюнок у `components/common/brand-mark` (сайдбар), `extension/icons/mark.svg` (попап розширення) і в `#splash` (`renderer/index.html`) — міняти разом; після зміни іконки підняти версію в `extension/manifest.json`, щоб Chrome перезавантажив розширення.

## Набори тестових даних

- «Тестовий режим» має набори: порожня, звичайна, усі стани, багато. З dev: `npm run dev -- -- --vault-sandbox --vault-sandbox-reset --vault-sandbox-seed=many` (`states`, `demo`; без `seed` — порожня). Скриншоти: `SNAP_SANDBOX=1 SNAP_SET=many node scripts/snap.mjs <dir> /…`. UI-правки дивитись на «Усі стани» й «Багато».
- `src/main/services/seed/{sparse,extreme*,png}.ts` читає ще й Node напряму (`scripts/fixtures.mjs`): у них лише `import type`, значення приходять через контекст. Нова сутність чи блок — додати в набори.

## Оновлення і контраст

- `VAULT_SNAP_WHATS_NEW` підробляє оновлення для скриншотів і e2e; `VAULT_FAKE_PHONE_UPDATE=1` вмикає автооновлення сховища в прогонах.
- У Playwright контраст міряти до повносторінкового скриншота: після нього курсор лишається над карткою і дає хибні провали.
