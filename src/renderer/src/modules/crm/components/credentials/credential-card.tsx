import { type ReactElement } from 'react'
import { Copy, ExternalLink, Pencil, ShieldCheck, Trash2 } from 'lucide-react'
import {
  CREDENTIAL_KIND_LABEL,
  credentialMainLine,
  DB_ENGINE_LABEL,
  MAIL_SECURITY_LABEL,
  type Credential
} from '@shared/domain/credentials'
import { useApiMutation } from '@/api/query'
import { hostOf } from '@/lib/format/format'
import { openUrl } from '@/lib/platform/open-url'
import { copyText } from '@/components/common/actions/copy-text'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { EditHintText } from '@/components/common/record/detail-mode'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { KIND_ICON } from '../../model/credential-kinds'
import { CredentialForm } from './credential-form'
import { type CredentialOwner, type OwnerChoice } from '../../model/types'
import { CredentialPayment } from './credential-payment'
import { useInlineForm } from '../../hooks/use-inline-form'
import { RecordMenu, RecordMenuButton } from '@/features/record-menu/record-menu'
import { credentialMenu } from '../../model/credential-menu'
import { cellsOf } from './credential-cells'
import { QuickActions } from './quick-actions'
import { TermBadge } from './term-badge'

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
 * An access card, password-manager style: the kind's icon, the name and the main line (`user@host:22`), the kind's
 * quick action, then a cell per field with «Скопіювати» right next to the value, the payment and the term.
 */
export function CredentialCard({
  item,
  owner,
  owners
}: {
  item: Credential
  owner: CredentialOwner
  /** The client page: its pencil can move the access between the client and its projects. */
  owners?: OwnerChoice
}): ReactElement {
  const mode = useDetailMode()
  const [editing, setEditing] = useInlineForm('доступ')
  const remove = useApiMutation('credentials', 'remove', { successMessage: 'Доступ видалено' })

  if (editing)
    return (
      <CredentialForm
        initial={item}
        owner={owner}
        owners={owners}
        onDone={() => setEditing(false)}
      />
    )

  const Icon = KIND_ICON[item.kind]
  const line = credentialMainLine(item)
  const host = item.url ? hostOf(item.url) : ''
  const cells = cellsOf(item)
  const details = kindDetails(item)
  const quick = <QuickActions item={item} />
  return (
    // Right click and «⋯»: the same copies as the cells (secrets copied by main, cleared in 30 s).
    <RecordMenu
      def={credentialMenu}
      record={item}
      ctx={{ editing: mode.editing, onEdit: () => setEditing(true) }}
    >
      <Card className="group gap-3 bg-surface p-4" data-credential={item.kind}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-foreground/[0.07] text-muted-foreground">
            <Icon className="size-4" />
            <span className="sr-only">{CREDENTIAL_KIND_LABEL[item.kind]}</span>
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-body font-semibold" title={item.label}>
              {item.label}
            </div>
            {line && (
              <div
                className="selectable truncate font-mono text-meta text-muted-foreground"
                title={line}
                data-credential-line
              >
                {line}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {line && (
              <IconAction label="Скопіювати головний рядок" onClick={() => void copyText(line)}>
                <Copy />
              </IconAction>
            )}
            {item.url && item.kind !== 'account' && item.kind !== 'hosting' && (
              <IconAction label={`Відкрити ${host}`} onClick={() => void openUrl(item.url)}>
                <ExternalLink />
              </IconAction>
            )}
            <RecordMenuButton />
            <span data-edit-only className="flex items-center gap-0.5">
              <IconAction label="Змінити доступ" onClick={() => setEditing(true)}>
                <Pencil />
              </IconAction>
              <Confirm
                title={`Видалити доступ «${item.label}»?`}
                description="Паролі й ключі буде видалено без можливості відновлення. Регулярний платіж, якщо є, залишиться у Фінансах."
                onConfirm={() => remove.mutate(item.id)}
              >
                <IconAction label="Видалити доступ" className="hover:text-destructive">
                  <Trash2 />
                </IconAction>
              </Confirm>
            </span>
          </div>
        </div>
        {(details.length > 0 || item.secretsSet.includes('totp')) && (
          <div className="flex flex-wrap gap-1.5">
            {details.map((d) => (
              <Badge key={d}>{d}</Badge>
            ))}
            {item.secretsSet.includes('totp') && (
              <Badge>
                <ShieldCheck /> 2FA
              </Badge>
            )}
          </div>
        )}
        {cells.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">{cells}</div>
        ) : (
          // Editing: the row's pencil is right above, so the hint only says what is missing.
          <p className="text-caption text-muted-foreground">
            Логін і пароль ще не додано.
            {!mode.editing && (
              <>
                {' '}
                <EditHintText />
              </>
            )}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          {quick}
          <TermBadge item={item} />
        </div>
        <CredentialPayment item={item} />
        {item.notes && (
          <p className="line-clamp-2 text-caption text-muted-foreground">{item.notes}</p>
        )}
      </Card>
    </RecordMenu>
  )
}
