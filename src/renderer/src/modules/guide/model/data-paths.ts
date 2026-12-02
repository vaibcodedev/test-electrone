import type { AppInfo } from '@shared/domain/system'

export interface DataPathRow {
  label: string
  hint: string
  path: string
}

/** The folders the guide lists in «Ваші дані», in display order (empty until the info arrives). */
export function dataPathRows(info: AppInfo | undefined): DataPathRow[] {
  return info
    ? [
        { label: 'Папка даних', hint: 'усередині лежить база vault.db', path: info.dataDir },
        {
          label: 'Файли й картинки',
          hint: 'скриншоти, дизайни, вкладення, резюме',
          path: info.filesDir
        },
        { label: 'Бекапи', hint: 'файли .vaultbak, останні бекапи', path: info.backupsDir }
      ]
    : []
}
