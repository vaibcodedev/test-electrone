import { useState, type ReactElement } from 'react'
import { CREDENTIAL_KIND_LABEL, type Credential } from '@shared/domain/credentials'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible'
import { useInlineForm } from '@/hooks/form/use-inline-form'
import { KIND_ICON } from '../../../model/credential-kinds'
import { credentialMenu } from '../../../model/credential-menu'
import { type CredentialOwner, type OwnerChoice } from '../../../model/types'
import { CredentialActions } from '../credential-actions'
import { CredentialBody } from '../credential-body'
import { CredentialForm } from '../credential-form'
import { KindLine } from '../kind-line'
import { MainLine } from '../main-line'

/**
 * An access as one compact row, password-manager style: the kind's icon, the name, «Сервер · Hetzner» with the 2FA
 * and term badges, the main line (`deploy@203.0.113.10:22`) with its named copy; in the corner the kind's one
 * primary action («Термінал», «Відкрити»…), the fold and «⋯». The fold opens every field as a table (CredentialBody);
 * folded, nothing secret is mounted. Right click and «⋯»: every copy and action of the access (secrets copied by
 * main, cleared in 30 s).
 */
export function CredentialCard({
  item,
  owner,
  owners,
  defaultOpen = false
}: {
  item: Credential
  owner: CredentialOwner
  /** The client page: its pencil can move the access between the client and its projects. */
  owners?: OwnerChoice
  defaultOpen?: boolean
}): ReactElement {
  const mode = useDetailMode()
  const [editing, setEditing] = useInlineForm('доступ')
  const [open, setOpen] = useState(defaultOpen)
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
  const onEdit = (): void => setEditing(true)
  return (
    // The card's own width decides how much the corner says (`@container/credential`: 960 with the AI chat).
    <Collapsible open={open} onOpenChange={setOpen} className="@container/credential">
      <RecordCard
        layout="row"
        density="compact"
        menu={bindMenu(credentialMenu, item, { editing: mode.editing, onEdit })}
        data-credential={item.kind}
        data-open={open || undefined}
      >
        {/* The icon stands in the title, not in a column of its own: the lines under it start at the card's edge. */}
        <RecordCard.Title>
          <span className="mr-2.5 inline-grid size-9 place-items-center rounded-xl bg-foreground/[0.07] align-middle text-muted-foreground">
            <Icon className="size-4" />
            <span className="sr-only">{CREDENTIAL_KIND_LABEL[item.kind]}</span>
          </span>
          {item.label}
        </RecordCard.Title>
        <RecordCard.Menu>
          <CredentialActions item={item} open={open} onEdit={onEdit} />
        </RecordCard.Menu>
        <RecordCard.Description>
          <span className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-1 align-top">
            <KindLine item={item} />
          </span>
        </RecordCard.Description>
        <RecordCard.Body className="mt-1.5">
          <MainLine item={item} />
          <CollapsibleContent>
            <CredentialBody item={item} editing={mode.editing} />
          </CollapsibleContent>
        </RecordCard.Body>
      </RecordCard>
    </Collapsible>
  )
}
