import type { ReactElement } from 'react'
import { ShieldCheck } from 'lucide-react'
import type { Credential } from '@shared/domain/credentials'
import { Badge } from '@/components/ui/badge'
import { credentialKindLine } from '../../../model/credential-view'
import { TermBadge } from '../term-badge'

/**
 * The line under an access's name: «Сервер · Hetzner», then what needs an eye — «2FA» and the term («Діє до …»,
 * `warn` within 14 days, red once passed). Phrasing content only: it stands in the card's description `<p>`.
 */
export function KindLine({ item }: { item: Credential }): ReactElement {
  return (
    <>
      <span className="min-w-0 truncate">{credentialKindLine(item)}</span>
      {item.secretsSet.includes('totp') && (
        <Badge>
          <ShieldCheck /> 2FA
        </Badge>
      )}
      <TermBadge item={item} />
    </>
  )
}
