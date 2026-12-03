import { type ReactElement } from 'react'
import {
  CREDENTIAL_KIND_LABEL,
  credentialMainLine,
  type Credential
} from '@shared/domain/credentials'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { useInlineForm } from '@/hooks/form/use-inline-form'
import { KIND_ICON } from '../../../model/credential-kinds'
import { credentialMenu } from '../../../model/credential-menu'
import { type CredentialOwner, type OwnerChoice } from '../../../model/types'
import { CredentialActions } from '../credential-actions'
import { CredentialBody } from '../credential-body'
import { CredentialForm } from '../credential-form'

/**
 * An access card, password-manager style: the kind's icon, the name and the main line (`user@host:22`), the copy /
 * open / edit actions in the corner, then CredentialBody (badges, cells, quick action, payment, notes). Right click
 * and «⋯»: the same copies as the cells (secrets copied by main, cleared in 30 s).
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
  const onEdit = (): void => setEditing(true)
  return (
    <RecordCard
      layout="row"
      density="compact"
      menu={bindMenu(credentialMenu, item, { editing: mode.editing, onEdit })}
      data-credential={item.kind}
    >
      <RecordCard.Media>
        <span className="grid size-9 place-items-center rounded-xl bg-foreground/[0.07] text-muted-foreground">
          <Icon className="size-4" />
          <span className="sr-only">{CREDENTIAL_KIND_LABEL[item.kind]}</span>
        </span>
      </RecordCard.Media>
      <RecordCard.Title>{item.label}</RecordCard.Title>
      <RecordCard.Menu>
        <CredentialActions item={item} line={line} onEdit={onEdit} />
      </RecordCard.Menu>
      <RecordCard.Description className="font-mono text-meta">
        {line && (
          <span className="selectable block truncate" title={line} data-credential-line>
            {line}
          </span>
        )}
      </RecordCard.Description>
      <RecordCard.Body className="flex flex-col gap-3">
        <CredentialBody item={item} editing={mode.editing} />
      </RecordCard.Body>
    </RecordCard>
  )
}
