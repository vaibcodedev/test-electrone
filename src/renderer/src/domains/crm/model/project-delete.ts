import type { ProjectSummary } from '@shared/domain/crm'
import { plural } from '@/lib/format/format'

/**
 * «Видалити проєкт?» — the same words in the record menu and on the project page. The project's accesses go with it
 * for good when it leaves the trash (secrets included), so the confirmation says how many.
 */
export function projectDeleteText(p: Pick<ProjectSummary, 'credentialCount'>): string {
  const base = 'Проєкт піде в кошик на 30 днів разом із годинами й оплатами.'
  const n = p.credentialCount
  if (!n) return base
  return `${base} Його ${n} ${plural(n, ['доступ', 'доступи', 'доступів'])} разом із паролями й ключами буде видалено назавжди, коли проєкт зникне з кошика.`
}
