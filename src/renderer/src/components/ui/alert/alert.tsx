import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * A callout inside a page or a dialog (shadcn Alert): an icon, a title and a description. A tint, not a frame:
 * `warn` — something was left out but nothing failed (unknown fields of a JSON import), `destructive` — an error.
 */
const alertVariants = cva(
  'relative grid w-full grid-cols-[0_1fr] items-start gap-y-0.5 rounded-2xl px-3 py-2.5 text-body has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] has-[>svg]:gap-x-2.5 [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current',
  {
    variants: {
      variant: {
        default: 'bg-surface text-foreground',
        // The description stays foreground: muted text on a tint drops under 4.5:1.
        warn: 'bg-warn/10 text-warn *:data-[slot=alert-description]:text-foreground',
        destructive:
          'bg-destructive/8 text-destructive *:data-[slot=alert-description]:text-foreground'
      }
    },
    defaultVariants: { variant: 'default' }
  }
)

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>): React.ReactElement {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>): React.ReactElement {
  return (
    <div
      data-slot="alert-title"
      className={cn('col-start-2 min-h-4 font-semibold', className)}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<'div'>): React.ReactElement {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'col-start-2 grid justify-items-start gap-1 text-caption text-muted-foreground',
        className
      )}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription }
