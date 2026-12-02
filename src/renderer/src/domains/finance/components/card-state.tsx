import type { ReactElement, ReactNode } from 'react'
import { Illustration, type IllustrationName } from '@/components/common/feedback/illustration'
import { Check, Plus, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Empty card: icon in a circle, one line, an optional action — centred in the card. */
export function CardState({
  text,
  action,
  done,
  icon: Icon = Plus,
  illustration
}: {
  /** A 3D picture instead of the circle — only on the main tile of the screen. */
  illustration?: IllustrationName
  text: string
  action?: ReactNode
  done?: boolean
  /** What the action does: «+» adds a record, another icon for a jump elsewhere. */
  icon?: LucideIcon
}): ReactElement {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-2 text-center">
      {illustration ? (
        <Illustration name={illustration} />
      ) : (
        <span
          className={cn(
            'grid size-9 place-items-center rounded-full',
            done ? 'bg-success/15 text-success' : 'bg-foreground/7 text-muted-foreground'
          )}
        >
          {done ? <Check className="size-4" /> : <Icon className="size-4" />}
        </span>
      )}
      <p className="max-w-64 text-body text-muted-foreground">{text}</p>
      {action}
    </div>
  )
}
