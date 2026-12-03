import { type ReactElement } from 'react'
import {
  CREDENTIAL_KIND_HINT,
  CREDENTIAL_KIND_LABEL,
  CREDENTIAL_KINDS,
  type CredentialKind
} from '@shared/domain/credentials'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { KIND_ICON } from '../../../model/credential-kinds'

/** The kind's chips: picking one shows its fields; on an existing access it changes the kind. */
export function KindPicker({
  value,
  onChange
}: {
  value: CredentialKind | null
  onChange: (kind: CredentialKind) => void
}): ReactElement {
  return (
    <ToggleGroup
      type="single"
      variant="chip-neutral"
      size="sm"
      value={value ?? ''}
      onValueChange={(v) => v && onChange(v as CredentialKind)}
      aria-label="Тип доступу"
      className="flex-wrap justify-start"
    >
      {CREDENTIAL_KINDS.map((k) => {
        const Icon = KIND_ICON[k]
        return (
          <Tooltip key={k}>
            <TooltipTrigger asChild>
              <ToggleGroupItem value={k} data-kind={k}>
                <Icon />
                {CREDENTIAL_KIND_LABEL[k]}
              </ToggleGroupItem>
            </TooltipTrigger>
            <TooltipContent>{CREDENTIAL_KIND_HINT[k]}</TooltipContent>
          </Tooltip>
        )
      })}
    </ToggleGroup>
  )
}
