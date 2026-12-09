import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import type { FieldInputProps } from './credential-field-model'

/** A yes / no setting, its label beside the switch. */
export function SwitchInput({
  field: f,
  id,
  draft,
  wide
}: FieldInputProps<'switch'>): ReactElement {
  const { values, set } = draft
  return (
    <div className={cn('flex items-center gap-3 self-end pb-2', wide)}>
      <Switch id={id} checked={values[f.key] === true} onCheckedChange={(v) => set(f.key, v)} />
      <Label htmlFor={id} className="text-body text-foreground">
        {f.label}
      </Label>
    </div>
  )
}
