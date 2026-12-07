'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { CheckIcon, ChevronRightIcon, CircleIcon } from 'lucide-react'
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui'
import { DismissableLayer } from 'radix-ui/internal'
import {
  MENU_CHOICE_ITEM,
  MENU_CHOICE_MARK,
  MENU_ITEM,
  MENU_LABEL,
  MENU_SEPARATOR,
  MENU_SHORTCUT,
  MENU_SUB_TRIGGER,
  MENU_SURFACE,
  MENU_TOGGLE_ITEM,
  MENU_TOGGLE_MARK,
  SUBMENU_OFFSET
} from '@/lib/ui/menu-styles'
import { OVERLAY_COLLISION } from '@/lib/ui/collision'

function DropdownMenu({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  return <DropdownMenuPrimitive.Root data-slot="dropdown-menu" {...props} />
}

function DropdownMenuPortal({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Portal>) {
  return <DropdownMenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />
}

function DropdownMenuTrigger({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return <DropdownMenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

function DropdownMenuContent({
  className,
  sideOffset = 4,
  // Keep a gap to the window edge: with 0 the content touched it and its border got clipped.
  collisionPadding = OVERLAY_COLLISION,
  onPointerDownOutside,
  layerBranch = false,
  ref,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & {
  /**
   * Open sheets, dialogs and popovers take a click or focus inside this menu as their own, not as one outside
   * them. For a menu rendered away from the React tree of what it serves (the text menu, mounted once for the
   * whole window): a popover around the field would close the moment focus went into the menu.
   */
  layerBranch?: boolean
}) {
  const own = React.useRef<HTMLDivElement | null>(null)
  const content = (
    <DropdownMenuPrimitive.Content
      data-slot="dropdown-menu-content"
      ref={(node) => {
        own.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
      // A menu still fading out (data-state=closed, kept for the exit animation) took a click on its own trigger
      // for a click outside and closed the menu that click had just reopened. Only an open menu dismisses.
      onPointerDownOutside={(e) => {
        if (own.current?.dataset.state === 'closed') e.preventDefault()
        onPointerDownOutside?.(e)
      }}
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      className={cn(
        MENU_SURFACE,
        'z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-32 origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto shadow-md ease-soft data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
        className
      )}
      {...props}
    />
  )
  return (
    <DropdownMenuPrimitive.Portal>
      {/* Inside the portal, which mounts with the content: a branch registers the node it has on mount. */}
      {layerBranch ? <DismissableLayer.Branch asChild>{content}</DismissableLayer.Branch> : content}
    </DropdownMenuPrimitive.Portal>
  )
}

function DropdownMenuGroup({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Group>) {
  return <DropdownMenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
}

function DropdownMenuItem({
  className,
  inset,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  inset?: boolean
  variant?: 'default' | 'destructive'
}) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={inset || undefined}
      data-variant={variant}
      className={cn(
        MENU_ITEM,
        // A link to the current page (sidebar flyout): same marking as the sidebar's own current item.
        'aria-[current=page]:bg-accent aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:[&_svg]:text-chart-1!',
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  mark = 'start',
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem> & {
  /**
   * `start` — a choice among values: ✓ where the icon would be. `end` — an on/off state with its own icon
   * (children start with it): ✓ at the end of the row while it is on.
   */
  mark?: 'start' | 'end'
}) {
  const indicator = (
    <DropdownMenuPrimitive.ItemIndicator>
      <CheckIcon className="size-4" />
    </DropdownMenuPrimitive.ItemIndicator>
  )
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      className={cn(mark === 'end' ? MENU_TOGGLE_ITEM : MENU_CHOICE_ITEM, className)}
      checked={checked}
      {...props}
    >
      {mark === 'start' && <span className={MENU_CHOICE_MARK}>{indicator}</span>}
      {children}
      {mark === 'end' && <span className={MENU_TOGGLE_MARK}>{indicator}</span>}
    </DropdownMenuPrimitive.CheckboxItem>
  )
}

function DropdownMenuRadioGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>) {
  return <DropdownMenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />
}

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(MENU_CHOICE_ITEM, className)}
      {...props}
    >
      <span className={MENU_CHOICE_MARK}>
        <DropdownMenuPrimitive.ItemIndicator>
          <CircleIcon className="size-2 fill-current" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.RadioItem>
  )
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
  inset?: boolean
}) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      data-inset={inset || undefined}
      className={cn(MENU_LABEL, className)}
      {...props}
    />
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn(MENU_SEPARATOR, className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span data-slot="dropdown-menu-shortcut" className={cn(MENU_SHORTCUT, className)} {...props} />
  )
}

/** Closes the submenu this content belongs to. */
const SubCloseContext = React.createContext<(() => void) | null>(null)

function DropdownMenuSub({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Sub>) {
  const [own, setOwn] = React.useState(defaultOpen)
  const change = React.useRef(onOpenChange)
  React.useEffect(() => {
    change.current = onOpenChange
  })
  const setOpen = React.useCallback((next: boolean) => {
    setOwn(next)
    change.current?.(next)
  }, [])
  const close = React.useCallback(() => setOpen(false), [setOpen])
  return (
    <SubCloseContext.Provider value={close}>
      <DropdownMenuPrimitive.Sub
        data-slot="dropdown-menu-sub"
        open={openProp ?? own}
        onOpenChange={setOpen}
        {...props}
      />
    </SubCloseContext.Provider>
  )
}

/**
 * Radix closes a submenu when focus leaves it, but ignores focus that stays inside a layer branch — and a
 * `layerBranch` menu is a branch as a whole, its own rows included: two submenus stayed open side by side. So the
 * same rule is applied here: focus back in the parent menu, anywhere but on the row that opened this one, closes it.
 * (While the pointer travels to the submenu, Radix moves no focus, so the diagonal path still works.)
 */
function useCloseOnParentFocus(): (node: HTMLElement | null) => void {
  const close = React.useContext(SubCloseContext)
  const [node, setNode] = React.useState<HTMLElement | null>(null)
  React.useEffect(() => {
    if (!node || !close) return
    const trigger = document.getElementById(node.getAttribute('aria-labelledby') ?? '')
    const parent = trigger?.closest('[role="menu"]')
    if (!parent) return
    const onFocus = (e: FocusEvent): void => {
      const target = e.target
      if (!(target instanceof Element) || target === trigger) return
      if (target.closest('[role="menu"]') === parent) close()
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [node, close])
  return setNode
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
  inset?: boolean
}) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset || undefined}
      className={cn(MENU_SUB_TRIGGER, className)}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto" />
    </DropdownMenuPrimitive.SubTrigger>
  )
}

function DropdownMenuSubContent({
  className,
  collisionPadding = OVERLAY_COLLISION,
  ref,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>) {
  const watch = useCloseOnParentFocus()
  const attach = React.useCallback(
    (node: HTMLDivElement | null) => {
      watch(node)
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [watch, ref]
  )
  return (
    <DropdownMenuPrimitive.SubContent
      ref={attach}
      {...SUBMENU_OFFSET}
      collisionPadding={collisionPadding}
      data-slot="dropdown-menu-sub-content"
      className={cn(
        MENU_SURFACE,
        'z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-32 origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto shadow-lg ease-soft data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
        className
      )}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent
}
