import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { paneExitMs } from '@/lib/motion/motion'
import { withViewTransition } from '@/lib/motion/view-transition'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { useUi } from '@/stores/ui-store'
import { DetailShownContext } from './detail-shown'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { FILL, HOLD_MS, NOTHING_HELD } from './master-detail-model'

/**
 * Two-pane layout (shadcn Resizable): list on the left, detail editor on the right.
 * The detail pane appears only when something is open; the divider can be dragged.
 */
export function MasterDetail({
  list,
  detail,
  listSize = '34%',
  className
}: {
  list: ReactNode
  detail: ReactNode | null
  /** Default width of the list pane when detail is open. */
  listSize?: string
  className?: string
}): ReactElement {
  const [open] = useOpenParam()
  // Pages that load the opened record (useApi get) pass null for a frame while switching A → B: keep A until B
  // arrives, or the pane vanished and the list jumped to full width. Not when A itself is gone (deleted while
  // open): only while ?open= points to another record than the one on screen. On close A stays for its exit.
  const [held, setHeld] = useState(NOTHING_HELD)
  if (detail && (held.node !== detail || held.open !== open)) setHeld({ node: detail, open })
  // The open record itself is gone (trashed): let it go now, or closing it a moment later brought it back.
  else if (!detail && open && held.node && held.open === open) setHeld(NOTHING_HELD)
  const holding = !detail && !!open && !!held.node && held.open !== open
  // Closed (Esc, ✕): the last record stays for the exit motion, inert, then goes. Closed by «У кошик» (DetailPane
  // closes right after the delete starts): it has faded out already, a second exit would only hold an empty column.
  const closing = !detail && !open && !!held.node
  const heldLeaving = useUi((s) => !!held.open && !!s.leaving[held.open])
  const group = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!holding && !closing) return
    const exit = heldLeaving ? 0 : paneExitMs()
    // The list taking the freed width is cross-faded (a view transition of the group alone), not snapped: its
    // rows and tiles jumped to the new width the moment the pane went.
    const release = (): void =>
      closing
        ? withViewTransition(() => setHeld(NOTHING_HELD), group.current)
        : setHeld(NOTHING_HELD)
    const timer = setTimeout(release, holding ? HOLD_MS : exit)
    return () => clearTimeout(timer)
  }, [holding, closing, heldLeaving])
  const shown = detail ?? (holding || closing ? held.node : null)
  return (
    // One group whether or not a record is open: the list stays mounted, so opening a record keeps its scroll.
    // Panels clip their content (overflow hidden): 4px of room on every side keeps focus rings and the pane's
    // shadow whole; the group's negative margin gives the room back, so the layout doesn't move. Auto size (the
    // library sets 100% inline): at 100% the box stayed the parent's size and lost 8px on one side to the margins.
    <ResizablePanelGroup
      elementRef={group}
      orientation="horizontal"
      style={FILL}
      className={cn('-m-1 min-h-0 flex-1', className)}
    >
      {/* Alone, the list takes the whole width; its size limits apply only next to a record. */}
      <ResizablePanel
        id="list"
        defaultSize={shown ? listSize : undefined}
        minSize={shown ? '240px' : undefined}
        maxSize={shown ? '60%' : undefined}
        className={cn('flex min-h-0 flex-col p-1', shown && 'pr-2.5')}
      >
        <DetailShownContext.Provider value={!!shown}>{list}</DetailShownContext.Provider>
      </ResizablePanel>
      {shown && (
        <>
          <ResizableHandle className="bg-transparent hover:bg-border" />
          <ResizablePanel
            id="detail"
            minSize="420px"
            inert={closing || undefined}
            className={cn(
              'flex min-h-0 min-w-0 flex-col p-1 pl-2.5',
              // The mirror of animate-pane (fade + 6px to the side), held at its end until unmount; a
              // reduced-motion setting drops the hold (exitMs) along with the motion.
              closing && 'pointer-events-none animate-pane-out'
            )}
          >
            {shown}
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  )
}
