import type { ClientSummary } from '@shared/domain/crm'
import { plural } from '@/lib/format/format'

/**
 * «Видалити клієнта?» — the same words in the record menu and on the client page. The client's own accesses go with
 * it for good when it leaves the trash (secrets included), so the confirmation says how many.
 */
export function clientDeleteText(c: Pick<ClientSummary, 'credentialCount'>): string {
  const base = 'Клієнт піде в кошик на 30 днів. Проєкти залишаться без клієнта.'
  const n = c.credentialCount
  if (!n) return base
  return `${base} Його ${n} ${plural(n, ['доступ', 'доступи', 'доступів'])} разом із паролями й ключами буде видалено назавжди, коли клієнт зникне з кошика. Доступи проєктів залишаться.`
}
