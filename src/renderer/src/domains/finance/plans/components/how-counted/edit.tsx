import { type ReactElement, type ReactNode } from 'react'
import { Pencil } from 'lucide-react'
import { IconAction } from '@/components/common/actions/icon-action'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/**
 * «Змінити» next to a line: the assumption edited in place, in a popover (forms there are always editable). `trigger` —
 * another button than the pencil (a link in a sentence).
 */
export function Edit({
  label,
  children,
  trigger
}: {
  label: string
  children: ReactNode
  trigger?: ReactElement
}): ReactElement {
  return (
    <Popover>
      <PopoverTrigger asChild>
        {trigger ?? (
          <IconAction label={label}>
            <Pencil />
          </IconAction>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col gap-3 p-4">
        {children}
        <p className="text-caption text-muted-foreground">Діє для всіх планів.</p>
      </PopoverContent>
    </Popover>
  )
}
