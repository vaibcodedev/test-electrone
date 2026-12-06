import type { ReactElement } from 'react'
import { ShieldCheck } from 'lucide-react'
import { DB_ENGINE_LABEL, MAIL_SECURITY_LABEL, type Credential } from '@shared/domain/credentials'
import { EditHintText } from '@/components/common/record/detail-mode'
import { Badge } from '@/components/ui/badge'
import { cellsOf } from '../credential-cells'
import { CredentialPayment } from '../credential-payment'
import { QuickActions } from '../quick-actions'
import { TermBadge } from '../term-badge'

/** What the kind's badges say next to the main line: the DB engine, SSL, the mail encryption. */
function kindDetails(item: Credential): string[] {
  const f = item.fields
  if (item.kind === 'database')
    return [DB_ENGINE_LABEL[f.engine ?? 'postgresql'], ...(f.ssl ? ['SSL'] : [])]
  if (item.kind === 'ftp') return [(f.protocol ?? 'sftp').toUpperCase()]
  if (item.kind === 'mail') return [MAIL_SECURITY_LABEL[f.security ?? 'ssl']]
  return []
}

/**
 * The access card under its name: the kind's badges, a cell per field with «Скопіювати» (secrets stay dots and are
 * copied by main: cellsOf), the kind's quick action and the term, the payment, the notes.
 */
export function CredentialBody({
  item,
  editing
}: {
  item: Credential
  editing: boolean
}): ReactElement {
  const cells = cellsOf(item)
  const details = kindDetails(item)
  const totp = item.secretsSet.includes('totp')
  return (
    <>
      {(details.length > 0 || totp) && (
        <div className="flex flex-wrap gap-1.5">
          {details.map((d) => (
            <Badge key={d}>{d}</Badge>
          ))}
          {totp && (
            <Badge>
              <ShieldCheck /> 2FA
            </Badge>
          )}
        </div>
      )}
      {cells.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-2">
          {cells}
        </div>
      ) : (
        // Editing: the pencil is right above, so the hint only says what is missing.
        <p className="text-caption text-muted-foreground">
          Логін і пароль ще не додано.
          {!editing && (
            <>
              {' '}
              <EditHintText />
            </>
          )}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        <QuickActions item={item} />
        <TermBadge item={item} />
      </div>
      <CredentialPayment item={item} />
      {item.notes && (
        <p className="line-clamp-2 text-caption text-muted-foreground">{item.notes}</p>
      )}
    </>
  )
}
