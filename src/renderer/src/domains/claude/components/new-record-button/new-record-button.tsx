import type { ReactElement } from 'react'
import { ChevronDown, Plus } from 'lucide-react'
import { CLAUDE_KIND_LABEL, CLAUDE_KINDS, type ClaudeKind } from '@shared/domain/claude'
import { Button } from '@/components/ui/button'
import { ButtonGroup, ButtonGroupSeparator } from '@/components/ui/button-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { IconAction } from '@/components/common/actions/icon-action'

/**
 * Split button: the main part creates the filtered kind (N presses it: it comes first), the arrow any kind.
 * `kind` — the kind the list is filtered by, if any.
 */
export function NewRecordButton({
  kind,
  pending,
  onCreate,
  onCreateKind
}: {
  kind: ClaudeKind | undefined
  pending: boolean
  onCreate: () => void
  onCreateKind: (kind: ClaudeKind) => void
}): ReactElement {
  return (
    <ButtonGroup>
      <Button variant="lime" onClick={onCreate} disabled={pending}>
        <Plus /> {kind ? CLAUDE_KIND_LABEL[kind] : 'Запис'}
      </Button>
      <ButtonGroupSeparator className="bg-lime-foreground/20" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconAction label="Вибрати тип" variant="lime" size="icon" disabled={pending}>
            <ChevronDown />
          </IconAction>
        </DropdownMenuTrigger>
        {/* Focus stays with the new record's title: returning it to the chevron would steal it from InlineTitle. */}
        <DropdownMenuContent align="end" onCloseAutoFocus={(e) => e.preventDefault()}>
          {CLAUDE_KINDS.map((k) => (
            <DropdownMenuItem key={k} onSelect={() => onCreateKind(k)}>
              {CLAUDE_KIND_LABEL[k]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  )
}
