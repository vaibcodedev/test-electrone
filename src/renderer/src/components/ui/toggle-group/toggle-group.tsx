'use client'

import * as React from 'react'
import { type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'

import { toggleVariants } from '@/components/ui/toggle'

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants> & {
    spacing?: number
  }
>({
  size: 'default',
  variant: 'default',
  spacing: 0
})

function ToggleGroup({
  className,
  variant,
  size,
  spacing = 1.5,
  children,
  disabled,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> &
  VariantProps<typeof toggleVariants> & {
    spacing?: number
  }) {
  // Read-only in a record's view mode, for the keyboard too (see SelectTrigger).
  const viewMode = useReadOnly()
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      disabled={disabled || viewMode}
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      style={{ '--gap': spacing } as React.CSSProperties}
      className={cn(
        'group/toggle-group flex w-fit flex-wrap items-center gap-[--spacing(var(--gap))] rounded-full',
        // Radius 18, not full: one row still reads as a pill, a wrapped track stays a block instead of a big oval.
        'data-[variant=segment]:flex-nowrap data-[variant=segment]:gap-0.5 data-[variant=segment]:rounded-xl data-[variant=segment]:bg-surface data-[variant=segment]:p-1',
        className
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size, spacing }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  )
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> & VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext)

  return (
    // Service attributes after the props (as in Button): a Tooltip trigger (asChild) merges its own data-slot in,
    // and the detail-mode CSS must still see data-slot="toggle-group-item".
    <ToggleGroupPrimitive.Item
      {...props}
      data-slot="toggle-group-item"
      data-variant={context.variant || variant}
      data-size={context.size || size}
      data-spacing={context.spacing}
      className={cn(
        toggleVariants({
          variant: context.variant || variant,
          size: context.size || size
        }),
        'w-auto min-w-0 shrink-0 focus:z-10 focus-visible:z-10',
        // Segment track has p-1: items are 8px shorter so the whole control matches an input's height (36px).
        // `touch` (the phone app): the tap area still reaches the track's edges — 44px, as Apple HIG asks.
        (context.variant || variant) === 'segment' &&
          (
            {
              default: 'h-7',
              sm: 'h-6',
              xs: 'h-6',
              lg: 'h-8',
              touch: 'relative h-9 after:absolute after:inset-x-0 after:-inset-y-1'
            } as const
          )[(context.size || size || 'default') as 'default'],
        className
      )}
    >
      {children}
    </ToggleGroupPrimitive.Item>
  )
}

export { ToggleGroup, ToggleGroupItem }
