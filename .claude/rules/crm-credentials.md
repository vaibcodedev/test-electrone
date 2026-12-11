---
paths:
  - "src/main/domains/crm/**"
  - "src/main/db/schema/crm.ts"
  - "src/main/services/secret-{box,clipboard}.ts"
  - "src/main/core/totp.ts"
  - "src/shared/totp.ts"
  - "src/shared/api/crm.ts"
  - "src/shared/domain/{crm,credentials}/**"
  - "src/shared/domain/finance/subscriptions.ts"
  - "src/renderer/src/domains/crm/**"
  - "tests/**/*{credentials,crm}*"
---

# CRM і доступи

Що з доступів бачать пошук і ШІ — `.claude/rules/ai.md` («Що бачить ШІ»).

- **Доступи** (`shared/domain/credentials.ts`, `main/domains/crm/credentials/`): 8 типів, несекретні поля — JSON `fields`, зайві секрети — зашифрований JSON `secrets`; 2FA-код рахує main (RFC 6238) і віддає лише код; скопійований секрет буфер очищає через 30 с. Оплата доступу — посилання на підписку Фінансів (`subscriptionId`); підписка з `ownExpense = false` («Платить клієнт») не входить в жодну суму, але лишається в календарі. Клієнт показує й доступи своїх проєктів (групи за проєктом).
- **Картка доступу** (вигляд — `docs/design-system.md` §10 «Доступи»): згорнута не монтує жодного секрету й не питає код 2FA — поля, показ секретів і TOTP живуть лише в `CollapsibleContent` (розмонтовується при згортанні). Одна головна дія за типом — `primaryOf` (`model/credential-view.ts`), решта — у `credentialMenu`; дія меню повторює кнопку (секрети — лише `copySecret` через main). Видалення — тільки пункт меню з підтвердженням. Пошук секції — на клієнті (`matchesCredential`, доступів у записі мало), ніколи не по секретах.
- **CRM:** «Новий клієнт» не питає оплату — «Оплата за замовчуванням» приходить з «Найняли» або з першого проєкту клієнта і підставляється в його нові проєкти. Канбан проєкту — `boards.projectId` (`boards.list({ projectId })`, кнопка «Створити дошку» на сторінці проєкту).
