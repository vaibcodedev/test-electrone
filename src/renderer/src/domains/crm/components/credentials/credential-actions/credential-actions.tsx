import type { ReactElement } from 'react'
import { ChevronDown, Pencil } from 'lucide-react'
import type { Credential } from '@shared/domain/credentials'
import { IconAction } from '@/components/common/actions/icon-action'
import { CollapsibleTrigger } from '@/components/ui/collapsible'
import { PrimaryAction } from '../primary-action'

/**
 * The access card's corner, before «⋯»: the kind's one primary action, the fold (all fields), and — while the record
 * is edited — the pencil. Deleting is in «⋯» (asked first), not a bin on every card. No secret passes through here.
 */
export function CredentialActions({
  item,
  open,
  onEdit
}: {
  item: Credential
  open: boolean
  onEdit: () => void
}): ReactElement {
  return (
    <>
      <PrimaryAction item={item} className="mr-1" />
      <CollapsibleTrigger asChild>
        <IconAction label={open ? 'Згорнути поля' : 'Усі поля'} data-credential-fold>
          <ChevronDown className="transition-transform duration-200 ease-soft in-aria-expanded:rotate-180" />
        </IconAction>
      </CollapsibleTrigger>
      <span data-edit-only className="flex items-center">
        <IconAction label="Змінити доступ" onClick={onEdit}>
          <Pencil />
        </IconAction>
      </span>
    </>
  )
}
