import type { TrashItem } from '@shared/domain/system'
import { plural } from '@/lib/format/format'
import { shortTitle } from '@/lib/format/short-title'

export const records = (n: number): string => `${n} ${plural(n, ['запис', 'записи', 'записів'])}`
const accesses = (n: number): string => `${n} ${plural(n, ['доступ', 'доступи', 'доступів'])}`

/**
 * «Видалити назавжди?» of one record. A client's or a project's own accesses go with it (FK cascade, secrets
 * included) — the count comes from main, as in the delete dialogs of CRM (`client-delete.ts`, `project-delete.ts`).
 */
export function purgeText(item: Pick<TrashItem, 'title' | 'credentialCount'>): string {
  const base = `«${shortTitle(item.title)}» буде видалено без можливості відновлення.`
  const n = item.credentialCount ?? 0
  if (!n) return base
  return `${base} Разом із ним назавжди зникнуть його ${accesses(n)} з паролями й ключами.`
}

/** «Очистити кошик?»: how many records, and how many accesses of the clients and projects in it go along. */
export function emptyText(total: number, credentials: number): string {
  const base = `${records(total)} буде видалено назавжди. Відновити не можна.`
  if (!credentials) return base
  return `${base} Разом із клієнтами й проєктами зникнуть їхні ${accesses(credentials)} з паролями й ключами.`
}
