import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { FILL_REQUIRED } from '@/lib/form/form-validity'
import { Badge } from '@/components/ui/badge'

/**
 * Why a form's submit is off («Заповніть: Назва»): a warn badge in the footer. A live region that is always mounted
 * (one that appears together with its text is not announced). The generic phrase steps aside once a field shows what
 * is wrong. Shared by FormDialog and dialogs that build their own footer (EventDialog).
 */
export function FormReason({ id, reason }: { id: string; reason?: string }): ReactElement {
  return (
    <div id={id} aria-live="polite" className="flex min-w-0 flex-1 self-center">
      {reason && (
        <Badge
          variant="warn"
          className={cn(
            'h-auto rounded-lg text-left leading-snug whitespace-normal',
            reason === FILL_REQUIRED &&
              'group-has-aria-invalid/form:hidden group-has-data-[invalid=true]/form:hidden'
          )}
        >
          {reason}
        </Badge>
      )}
    </div>
  )
}
