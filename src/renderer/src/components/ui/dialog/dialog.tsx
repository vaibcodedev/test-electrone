'use client'

import * as React from 'react'
import { EditableScope } from '@/components/common/record/editable-scope'
import { cn } from '@/lib/utils'
import { DIALOG_MAX_HEIGHT } from '@/lib/ui/dialog-styles'
import { XIcon } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'

import { Button } from '@/components/ui/button'
import { OverlayOpenContext, useHeldWhileClosing } from '@/hooks/ui/use-overlay-hold'
import { useMarkModal } from '@/hooks/ui/use-modal-open'
import { useReturnFocus } from '@/hooks/ui/use-return-focus'

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return (
    <OverlayOpenContext.Provider value={props.open}>
      <DialogPrimitive.Root data-slot="dialog" {...props} />
    </OverlayOpenContext.Provider>
  )
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-black/50 duration-200 ease-soft data-[state=closed]:duration-150 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
        className
      )}
      {...props}
    />
  )
}

/** Counted while the dialog's content is mounted: the toasts move to the top meanwhile (sonner.tsx). */
function ModalMark() {
  useMarkModal()
  return null
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
}) {
  // The body of the last open render stays while the dialog fades out (overlay-hold).
  const body = useHeldWhileClosing(children)
  // Opened by state (no DialogTrigger): focus goes back to what had it, not to <body>.
  const returnFocus = useReturnFocus(onCloseAutoFocus)
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-scroll-hover
        className={cn(
          'fixed top-[50%] left-[50%] z-50 grid w-full grid-cols-[minmax(0,1fr)] max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 overflow-y-auto scrollbar-gutter-auto rounded-3xl border bg-card p-6 shadow-lg duration-200 ease-soft data-[state=closed]:duration-150 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-lg',
          DIALOG_MAX_HEIGHT,
          className
        )}
        {...props}
        onCloseAutoFocus={returnFocus}
      >
        <ModalMark />
        <EditableScope>{body}</EditableScope>
        {showCloseButton && (
          // A real 24×24 button with focus-visible (a bare 16px icon lit its ring on a mouse open, since Radix
          // focuses ✕ in a dialog without fields). No Tooltip on purpose: it would pop up on open for the same reason.
          <DialogPrimitive.Close asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Закрити"
              className="absolute top-4 right-4"
            >
              <XIcon className="size-4" />
            </Button>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...props}
    />
  )
}

/**
 * The scrolling middle of a tall dialog: the header and the footer stay in place. The content around it is a
 * column (`flex flex-col`). The negative margins give focus rings room inside the scroll area.
 */
function DialogBody({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-body"
      data-scroll-hover
      className={cn(
        '-mx-6 -my-1 min-h-0 overflow-y-auto px-6 py-1 scrollbar-gutter-auto',
        className
      )}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Закрити</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-heading leading-none font-semibold', className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-body text-muted-foreground', className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger
}
