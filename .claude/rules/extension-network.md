---
paths:
  - "extension/**"
  - "src/main/services/{capture-*,extension-*,link-service}.ts"
  - "src/main/services/link-meta/**"
  - "tests/**/*{extension,capture,link-meta,bookmarks}*"
---

# Розширення й мережа закладок

- **Розширення**: сервер захоплення змінюється лише адитивно (старі попапи мають працювати); підключення — `/pair` з підтвердженням у Vault, а не копіюванням ключа; розширення живе в `<userData справжнього профілю>/extension` і саме перезавантажується при новій версії; поле `key` у manifest фіксує його id.
- **Мережа для закладок** (`main/services/link-meta/`): лише публічні http(s) (SSRF: приватні діапазони, localhost, metadata, порти, редиректи перевіряються на кожному кроці, з'єднання йде на перевірену IP); ліміти часу й розміру; SVG не зберігається; у журнал — лише домен.
- Автозапуск Vault у скриптах і тестах — з `VAULT_FAKE_LINK_META: '1'` (`.claude/rules/testing-scripts.md`), інакше закладки тестових даних ходять у реальну мережу.
