import * as React from 'react'
import { EditableScope } from '@/components/common/record/editable-scope'
import { cn } from '@/lib/utils'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { OverlayOpenContext, useHeldWhileClosing } from '@/hooks/ui/use-overlay-hold'
import { OVERLAY_COLLISION } from '@/lib/ui/collision'

function Popover({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return (
    <OverlayOpenContext.Provider value={props.open}>
      <PopoverPrimitive.Root data-slot="popover" {...props} />
    </OverlayOpenContext.Provider>
  )
}

function PopoverTrigger({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent({
  className,
  align = 'center',
  sideOffset = 4,
  // Keep a gap to the window edge: with 0 the content touched it and its border got clipped.
  collisionPadding = OVERLAY_COLLISION,
  children,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  // Never taller than the room between its trigger and the window edge (minus collisionPadding: the top keeps clear of
  // the Windows caption buttons) — a calendar with a time field on a 640px window went over the top. The rest scrolls.
  // A search cleared on close doesn't refill the list while the popover fades out (overlay-hold).
  // A popover holding a Command is rounded-xl whatever the caller passes: 18 − the group's 6px = the items' 12
  // (concentric corners; :has() outweighs a caller's rounded-*). It doesn't scroll itself but is a column the Command
  // fills: only its list scrolls and the search field stays — a scrolling popover around a scrolling list gave two
  // scrollbars, and the field went up with the rows.
  const body = useHeldWhileClosing(children)
  return (
    // EditableScope inside the content, not around it: the portal's Radix Presence needs a DOM node to wait for
    // the exit animation, and a context provider in its place made every popover vanish at once on close.
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          'z-50 max-h-(--radix-popover-content-available-height) w-72 origin-(--radix-popover-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border border-overlay-edge has-data-[slot=command]:flex has-data-[slot=command]:flex-col has-data-[slot=command]:overflow-hidden has-data-[slot=command]:rounded-xl bg-popover p-4 text-popover-foreground shadow-md outline-hidden ease-soft data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          className
        )}
        {...props}
      >
        <EditableScope>{body}</EditableScope>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  )
}

function PopoverAnchor({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

function PopoverHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="popover-header"
      className={cn('flex flex-col gap-1 text-body', className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return <div data-slot="popover-title" className={cn('font-medium', className)} {...props} />
}

function PopoverDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="popover-description"
      className={cn('text-muted-foreground', className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverAnchor,
  PopoverHeader,
  PopoverTitle,
  PopoverDescription
}
