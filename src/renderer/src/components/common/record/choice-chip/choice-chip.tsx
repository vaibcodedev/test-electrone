import type { ReactElement, ReactNode } from 'react'
import { ChevronDown, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

export interface ChoiceChipOption<T extends string> {
  value: T
  label: string
  /** A small colour mark before the label (severity, purpose). */
  dot?: ReactNode
}

/**
 * One value out of a short list as a chip in the row under a record's title («Тип  Промт», «Статус  В роботі»), in a
 * record that saves itself. Pressed, a menu with the options opens. `empty` (a value that means «not set», like «Не
 * оцінена») shows «+ Важливість» instead of the value.
 */
export function ChoiceChip<T extends string>({
  label,
  value,
  options,
  onChange,
  empty
}: {
  label: string
  value: T
  options: readonly ChoiceChipOption<T>[]
  onChange: (value: T) => void
  /** The value that means «nothing chosen»: the chip then reads «+ label». */
  empty?: T
}): ReactElement {
  const current = options.find((o) => o.value === value)
  const unset = value === empty || !current
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="soft"
          size="sm"
          className="max-w-full min-w-0"
          aria-label={unset ? `Додати: ${label}` : `${label}: ${current.label}`}
        >
          {unset ? (
            <>
              <Plus /> {label}
            </>
          ) : (
            <>
              <span className="text-muted-foreground">{label}</span>
              {current.dot}
              <span className="min-w-0 truncate">{current.label}</span>
              <ChevronDown className="size-3.5 opacity-50" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80">
        <DropdownMenuRadioGroup value={value} onValueChange={(v) => onChange(v as T)}>
          {options.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>
              {o.dot}
              {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
