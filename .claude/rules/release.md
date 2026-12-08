---
paths:
  - "electron-builder.yml"
  - "dev-app-update.yml"
  - ".npmrc"
  - "build/**"
  - "scripts/publish-release.mjs"
  - "src/main/system/updater.ts"
  - "docs/release-token.md"
---

# Реліз: інсталятор і публікація

Коли й як випускати («заливай», порядок випуску, ніколи `--tags`, токен, «Чекай») — у корені `CLAUDE.md` («Версії та релізи»).

- **У пакет іде лише `out/**` і `resources/**`** (`files` в `electron-builder.yml`): зі списком самих винятків у `app.asar` потрапляли знімки, Storybook і тести (~50 МБ). Потрібен новий файл під час роботи — додати його явно (або в `extraResources`) і перевірити зібраний пакет.
- Збірка йде з `--publish never`, завантаження робить `scripts/publish-release.mjs`: один реліз на тег, файли по черзі (`setup.exe`, `.blockmap`, `beta.yml`). Вбудована публікація electron-builder вантажила паралельно і створювала дублі релізу.
- Бети читають `beta.yml` (`publish.channel: beta`); з 1.0.0 прибрати `channel` і поставити `releaseType: release`.
- **Інсталятор (NSIS, per-user, `oneClick: false`, `deleteAppDataOnUninstall: false` — видалення програми дані в `%APPDATA%\Vault` не чіпає).** Власний `build/installer.nsh` підключається electron-builder сам: `customCheckAppRunning` шукає лише `$INSTDIR\Vault.exe` точним шляхом (штатна перевірка шукала будь-який процес, шлях якого *починається* з папки встановлення, і знаходила сам інсталятор `Downloads\Vault-…-setup.exe` поруч із `Downloads\Vault`), закриває м’яко, потім силою, потім один раз через UAC (Vault, запущений від адміністратора); тихе оновлення UAC не викликає. Перевірити інсталятор наживо на цій машині не можна — він перезапише встановлений Vault користувача; діагностика в користувача: `HKCU/HKLM …\Uninstall\*` (DisplayName Vault: версія, папка) і `Win32_Process` з `vault` в імені чи шляху. Оновлення через сам Vault (electron-updater) цих проблем не має — інсталятор лежить у `%LOCALAPPDATA%\vault-updater`.
- `publish-release.mjs` публікує **коміт тега** (не HEAD — коміти після `npm version` не заважають), повторює завантаження до 4 разів, видаляє недовантажений файл і пропускає вже завантажені: якщо мережа обірвала завантаження 130 МБ, просто запустити `node scripts/publish-release.mjs` ще раз. Після публікації він робить локальний тег легким, як на GitHub (інакше VS Code пише «conflicting tags» — це нешкідливо, «Replace Local Tag(s)»).
