# Архітектура Vault: структура й SOLID

Цільова структура проєкту й правила роботи з нею. **Міграція йде етапами — [план.md](../план.md) §24.** Поки етап не закінчено, частина коду лежить по-старому (`modules/`, `features/`, `components/common`); нове пишемо за цією схемою, старе переносимо за планом.

Це не FSD: шарів `entities` / `widgets` / `features` немає. Домен — це предметна область застосунку (`finance`, `crm`, `freelance`…), поруч із нею — спільне ядро.

## 1. Потік даних

```
renderer: domains/<д>/views → hooks → api/ (useApi) → preload (rpc)
   → main/ipc → main/domains/<д>/api → service → repository → db
Контракт: shared/api/<д>.ts      Дані й схеми: shared/domains/<д>/
```

Renderer і main залежать від контракту `shared/api`, а не одне від одного. Залежності main передаються через конструктор (`main/container` — composition root).

## 2. Структура

```
src/
  shared/                      контракт main↔renderer, без залежностей від них
    api/                       index.ts (тип Api) + <домен>.ts (вузький інтерфейс домену)
    domains/<д>/               schema (zod), types, limits, labels, чиста логіка
    common/                    colors, dates, wikilinks, entity-types, app-map
  preload/                     rpc, on(whitelist), pathForFile
  main/
    container/                 composition root; кожен домен реєструється сам (register-<д>.ts)
    core/                      paths, config-store, registry, soft-repository, ordering, srs, logger…
    db/                        client, migrations/, schema/<домен>.ts
    ipc/                       rpc.ts, rpc-utils.ts (READ_METHODS)
    system/                    вікна, трей, автозапуск, апдейтер, текст-меню
    services/                  наскрізні, групами: backup/ search/ files/ ai/ extension/ …
    domains/<д>/               index.ts (register) · descriptor · repository · service · api · seeds
  renderer/src/
    app/                       провайдери, роутер, оболонка (збираються з реєстру)
    registry/                  збирає маніфести доменів
    api/                       client (типізований Proxy), query (useApi/useApiMutation), errors, events
    stores/                    глобальні стори (UI-стан), див. §7
    components/
      ui/                      shadcn — НЕ чіпаємо й не переносимо (шлях у components.json)
      common/                  form/ data/ feedback/ record/ editor/ media/ record-menu/ text-menu/
      layouts/                 оболонка, сайдбар, page-layout, record-page, master-detail
    hooks/  lib/               спільні, по темах
    domains/<д>/
      index.ts                 маніфест: routes, nav, searchPrefix, widget, recordMenu, aiActions, guideSection
      views/                   екрани
      components/              картки, секції, діалоги й форми (dialogs/ — коли їх багато)
      hooks/                   дані й логіка
      model/                   constants, menu, UI-мітки, props-інтерфейси
      store.ts                 тільки якщо домену потрібен власний стан
```

Домени renderer: предметні (boards, bookmarks, calendar, checklists, claude, components, crm, designs, dev, english, finance, fixes, freelance, ideas, jobs, knowledge, libraries, notes, review, snippets, guide) і застосункові (dashboard, settings, ai-chat, search, quick-add, trash, tags). Застосункові читають реєстр, а предметні їх не імпортують.

## 3. Правила залежностей

```
domains/<а>  → components/{ui,common,layouts}, hooks, lib, api, stores, shared   (свій код — вільно)
domains/<а>  ↛ domains/<б>            лише через registry або shared
components/*, hooks, lib ↛ domains
main/domains/<а> ↛ main/domains/<б>   лише через container (інтерфейси в конструктор)
shared       ↛ main, renderer
```

Порушення зупиняє збірку (етап 1 міграції). Виняток для чужого домену — лише публічний вхід `@/domains/x` (його `index.ts`), глибокі імпорти заборонені; кожен виняток видно у звіті перевірки.

## 4. Куди що класти

| Що | Куди |
|---|---|
| Тип, enum, мапа міток, що описують **дані** домену | `shared/domains/<д>/` (імпортується з main і renderer, з будь-якого домену) |
| Тон бейджа, пункт меню, ліміт поля форми — для UI одного домену | `domains/<д>/model/` |
| Використано у двох доменах | **правило двох:** переносимо в `components/common` (UI) або `lib` / `hooks` (логіка); не копіюємо й не імпортуємо з чужого домену |
| Чужий віджет, дія, пункт меню | через маніфест і `registry/` (головна, Ctrl+K, чат ШІ читають реєстр) |
| Компонент без знання про домен | `components/common/` (перевірка: чи працював би в іншому застосунку без змін?) |
| Знає про домен, показує через props | `domains/<д>/components/` |
| Бере дані, складає екран | `domains/<д>/views/` + `hooks/` |
| Константи, мітки, меню | ніколи в тілі компонента — у `model/` |

## 5. SOLID у цьому проєкті

Основа — стаття [Master SOLID principles in React functional components](https://ru.linkedin.com/pulse/master-solid-principles-react-functional-components-ankush-tagore?tl=ru) (її приклади про окремі компоненти, структури папок вона не дає). Нижче — що з неї беремо й де це в проєкті. Папки лише полегшують принципи, гарантують їх правила з §6.

**S — одна відповідальність.** Стаття розділяє `UserProfile` на `UserAvatar`, `UserInfo`, `LogoutButton`; у прикладі завантаження даних лишається в `UserProfile`, тому ми йдемо далі: *екран* (`views/`) складає, *компонент* (`components/`) лише показує, *хук* (`hooks/`) дістає дані, *model* тримає константи. Один компонент на файл.

**O — відкрито для розширення.** Стаття: замість `filter`-пропа в `ItemList` — `renderItem`. У проєкті: `VirtualList` з `renderItem`, слоти, а головне — **маніфест домену**: новий домен додає себе в меню, пошук, головну, чат ШІ й гайд, ядро не змінюється (`if (domain === 'x')` у ядрі — порушення).

**L — підстановка.** Стаття: окремий `Circle` замість `Shape` із перевизначеним стилем (приклад слабкий). У проєкті: варіанти — через `cva` у `ui/` (а не копії компонента); усі компоненти одного виду (меню запису, картка, поле) мають спільний контракт props і взаємозамінні.

**I — вузькі інтерфейси.** Стаття ділить `Button` на `ColoredButton` і `DisabledButton`. У проєкті: компонент отримує тільки потрібні поля (`Pick<Library, 'name' | 'status'>`, а не цілий запис; до ~8 props), а API — вузький інтерфейс на домен (`IdeasApi`, `CardsApi`), не один `CrudApi` на все.

**D — залежність від абстракцій.** Стаття виносить `IUserListProps` у спільний модуль для презентаційного й контейнерного компонентів. У проєкті: props-інтерфейс лежить у `model/types.ts` і його знають і компонент, і екран; екран бере реалізацію з хука; хук залежить від контракту `shared/api` через `useApi`; у main — залежності через конструктор, ніяких глобалів.

## 6. Чекліст для нового коду й огляду

Автоматично перевіряється збіркою: напрямок імпортів (§3), розмір файла (~300 рядків, виняток — із причиною), один експортований компонент на файл (крім «сімейств», як `Dialog*`).

Перевіряється оглядом:
1. Доменний компонент не робить запитів — дані приходять через props.
2. Компонент приймає не більше ~8 props; більше — розділити.
3. Константи, мітки, меню — у `model/`, а не в тілі компонента.
4. Розширення — через слот, `renderItem` чи маніфест, а не `if` за доменом.
5. Однорідні компоненти мають спільний контракт у `model`.
6. Тип чи константа, потрібні вдруге, — у `shared` / `common` за правилом двох.

## 7. Стор

**Зараз:** дані з main — лише TanStack Query через `useApi` / `useApiMutation` (у стор їх не копіюємо). Стан інтерфейсу — **Zustand** (`stores/ui.ts`: палітра, швидке додавання, фокус). Правило: сервер — Query, UI — стор.

**Де живе стор:** глобальний — `renderer/src/stores/<назва>.ts`; потрібний одному домену — `domains/<д>/store.ts`. Компонент підписується через селектор (`useUi((s) => s.paletteOpen)`), а не на весь стор. Стор не імпортує компоненти.

**Якщо виберемо MobX** (рішення не прийнято; обираючи, записати його тут і в `CLAUDE.md`): стор — клас із `makeAutoObservable`; кореневий стор складається з доменних і віддається через звичайний React context (`mobx-react-lite`: `observer` для компонентів). У MobX 7 `Provider` / `inject` прибрано — лише context із стабільним значенням (стор змінюємо, а не підміняємо значення провайдера). Не змішувати два менеджери стану для одних даних; серверні дані й далі в Query.

## 8. Storybook

Бібліотека компонентів для налагодження: історії лежать поруч із компонентом (`*.stories.tsx`), запуск — `npm run storybook`. Охоплює `components/ui`, `components/common`, `components/layouts` і доменні `components/`, показує обидві теми. Налаштування й правила написання історій — розділ додається після етапу налаштування (план.md §24).

## 9. Міграція і рефакторинг під SOLID

Переносячи файл у нову структуру, **одночасно рефакторимо його під SOLID** (це частина кожного етапу, не окремий пізніший):
- ділимо компонент за відповідальністю: екран / частини / хук даних / `model` (константи, мітки, меню);
- один експортований компонент на файл, props вузькі (`Pick<>`, до ~8), props-інтерфейс у `model/types.ts`;
- доменні компоненти без запитів — дані через props;
- повторюване у двох доменах — за правилом двох у `components/common` / `shared`.

Рамки: поведінка й вигляд **не змінюються** (збірка, unit і e2e зачеплених спеків — зелені); великі переписування логіки (не розкладка) виносимо окремим пунктом у `план.md`, а не ховаємо в перенос. **`components/ui` (дрібні блоки shadcn) не рефакторимо й не переносимо.**

Етапи, статус і домовленості про перенос — [план.md](../план.md) §24. Переноси роблять через `git mv` (історія зберігається) і скрипт, що оновлює імпорти; кожен етап — окремий зелений коміт.
