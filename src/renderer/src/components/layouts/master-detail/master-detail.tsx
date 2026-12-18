import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode
} from 'react'
import { cn } from '@/lib/utils'
import { paneExitMs } from '@/lib/motion/motion'
import { withViewTransition } from '@/lib/motion/view-transition'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { useUi } from '@/stores/ui-store'
import { DetailShownContext } from './detail-shown'
import { DetailExpandContext } from './detail-expand'
import { DetailEnterContext } from './detail-enter'
import { coverPage } from './cover-page'
import { useOpenParam } from '@/components/common/record/use-open-param'
import {
  DETAIL_MIN_HEIGHT_PX,
  DETAIL_MIN_PX,
  FILL,
  HOLD_MS,
  LIST_MIN_PX,
  FIRST_ENTRY,
  NOTHING_HELD
} from './master-detail-model'
import { useOverlayMode } from './use-overlay-mode'
import { usePageFrame } from '@/components/layouts/page'
import { pageHeading, rescueFocus, rowControl, rowOf } from '@/lib/ui/focus'

/**
 * Two-pane layout (shadcn Resizable): list on the left, detail editor on the right.
 * The detail pane appears only when something is open; the divider can be dragged.
 * Narrower than a readable list plus a record (by the group's width), the record opens over the page instead.
 */
export function MasterDetail({
  list,
  detail,
  listSize = '34%',
  className
}: {
  list: ReactNode
  detail: ReactNode | null
  /**
   * Default width of the list pane when detail is open. One value in every section (34%): per-page widths made the
   * record pane jump between sections. Another one only with its reason written at the call site.
   */
  listSize?: string
  className?: string
}): ReactElement {
  const [open] = useOpenParam()
  // Pages that load the opened record (useApi get) pass null for a frame while switching A → B: keep A until B
  // arrives, or the pane vanished and the list jumped to full width. Not when A itself is gone (deleted while
  // open): only while ?open= points to another record than the one on screen. On close A stays for its exit.
  const [held, setHeld] = useState(NOTHING_HELD)
  // B taking A's place comes in without the entry motion (DetailEnterContext): only a record opened from nothing
  // slides in. Decided when B arrives, while A is still the one held.
  const [entry, setEntry] = useState(FIRST_ENTRY)
  if (detail && entry.open !== open)
    setEntry({ open, animate: !held.node || !held.open || held.open === open })
  if (detail && (held.node !== detail || held.open !== open)) setHeld({ node: detail, open })
  // The open record itself is gone (trashed): let it go now, or closing it a moment later brought it back.
  else if (!detail && open && held.node && held.open === open) setHeld(NOTHING_HELD)
  const holding = !detail && !!open && !!held.node && held.open !== open
  // Closed (Esc, ✕): the last record stays for the exit motion, inert, then goes. Closed by «У кошик» (DetailPane
  // closes right after the delete starts): it has faded out already, a second exit would only hold an empty column.
  const closing = !detail && !open && !!held.node
  const heldLeaving = useUi((s) => !!held.open && !!s.leaving[held.open])
  const group = useRef<HTMLDivElement>(null)
  const [narrow, measureRef] = useOverlayMode(group)
  const frame = usePageFrame()
  // «На всю сторінку» (DetailPane): the record covers the page while this one stays open — another one opens beside
  // the list again. Not offered when it covers the page anyway.
  const [expandedFor, setExpandedFor] = useState<string | null>(null)
  const canExpand = !narrow && !frame?.whole
  const expanded = canExpand && !!open && expandedFor === open
  const expand = useMemo(
    () => (canExpand ? { expanded, toggle: () => setExpandedFor(expanded ? null : open) } : null),
    [canExpand, expanded, open]
  )
  // A page that scrolls as one (too short for its header and the list): a pane beside the list would scroll away
  // with it, so the record covers the page, as on a narrow one.
  const overlay = narrow || !!frame?.whole || expanded
  useEffect(() => {
    if (!holding && !closing) return
    const exit = heldLeaving ? 0 : paneExitMs()
    // The list taking the freed width is cross-faded (a view transition of the group alone), not snapped: its
    // rows and tiles jumped to the new width the moment the pane went. Over the list (overlay) nothing moves.
    const release = (): void =>
      closing && !overlay
        ? withViewTransition(() => setHeld(NOTHING_HELD), group.current)
        : setHeld(NOTHING_HELD)
    const timer = setTimeout(release, holding ? HOLD_MS : exit)
    return () => clearTimeout(timer)
  }, [holding, closing, heldLeaving, overlay])
  // Esc or ✕ from inside the record: the pane turns inert as it leaves and focus fell to <body>. The record's row
  // takes it (VirtualCollection hands it to the tile when the tiles come back); not in the list — the page heading.
  // Kept past the exit (a «Зберегти зміни?» fading out may still hold focus then); a record opened meanwhile ends it.
  const closingKey = closing ? held.open : null
  const rescue = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    if (!closingKey) return
    rescue.current?.()
    rescue.current = rescueFocus(
      () => rowControl(rowOf(closingKey, group.current ?? document)) ?? pageHeading(),
      { ms: 1500 }
    )
  }, [closingKey])
  useEffect(() => {
    if (open) rescue.current?.()
  }, [open])
  useEffect(() => () => rescue.current?.(), [])
  const shown = detail ?? (holding || closing ? held.node : null)
  // A record beside the list needs height too: under the page's header a short window left it ~300px (its title
  // and little else). Asked from the page while it shows; too little — the page scrolls as one and the record
  // covers it (overlay above).
  const needRoom = frame?.need
  const wantsRoom = !!shown && !narrow
  useLayoutEffect(() => {
    if (!wantsRoom || !needRoom) return
    return needRoom(DETAIL_MIN_HEIGHT_PX, group.current)
  }, [wantsRoom, needRoom])
  const beside = !!shown && !overlay
  // Over the page, what the record covers leaves the tab order once it has come in (globals.css → [data-covered]).
  const covering = overlay && !!shown && !closing
  useLayoutEffect(() => {
    const panel = covering && group.current?.querySelector(':scope > [data-detail-overlay]')
    return panel ? coverPage(panel) : undefined
  }, [covering, shown])
  return (
    // One group whether or not a record is open: the list stays mounted, so opening a record keeps its scroll.
    // Panels clip their content (overflow hidden): 4px of room on every side keeps focus rings and the pane's
    // shadow whole; the group's negative margin gives the room back, so the layout doesn't move. On the right the
    // room is 12px: the list hangs its scrollbar lane there (LANE_HANG + its px-1), so its rows, the record pane and
    // the page header end on one line. Auto size (the library sets 100% inline): at 100% the box stayed the parent's
    // size and lost 8px on one side to the margins.
    // Too narrow for both (useOverlayMode): the record panel leaves the row and covers the whole Page (`relative`),
    // the list keeps its full width under it; z-30 — over the page header stuck on top too (z-20, usePageStick).
    // The same tree either way: switching modes (the AI chat opened, the window resized) never remounts the record
    // and never loses an edit in progress.
    <ResizablePanelGroup
      elementRef={measureRef}
      orientation="horizontal"
      style={FILL}
      className={cn(
        '-my-1 -mr-3 -ml-1 min-h-0 flex-1 *:data-detail-overlay:absolute *:data-detail-overlay:inset-0 *:data-detail-overlay:z-30',
        className
      )}
    >
      {/* Alone, the list takes the whole width; its size limits apply only next to a record. */}
      <ResizablePanel
        id="list"
        defaultSize={beside ? listSize : undefined}
        minSize={beside ? `${LIST_MIN_PX}px` : undefined}
        maxSize={beside ? '60%' : undefined}
        className="flex min-h-0 flex-col py-1 pr-3 pl-1"
      >
        <DetailShownContext.Provider value={beside}>{list}</DetailShownContext.Provider>
      </ResizablePanel>
      {shown && (
        <>
          {/* `false` keeps the record panel at the same place in the tree when the divider goes. */}
          {!overlay && (
            <ResizableHandle
              aria-label="Ширина списку"
              className="bg-transparent hover:bg-border"
            />
          )}
          <ResizablePanel
            id="detail"
            minSize={overlay ? undefined : `${DETAIL_MIN_PX}px`}
            inert={closing || undefined}
            data-detail-overlay={overlay ? (closing ? 'closing' : 'open') : undefined}
            className={cn(
              'flex min-h-0 min-w-0 flex-col',
              // Over the page the record is the page: edge to edge, its radius the panel's own.
              overlay ? 'p-0' : 'py-1 pr-3 pl-2.5',
              // The mirror of animate-pane (fade + 6px to the side), held at its end until unmount; a
              // reduced-motion setting drops the hold (exitMs) along with the motion.
              closing && 'pointer-events-none animate-pane-out'
            )}
          >
            <DetailExpandContext.Provider value={expand}>
              <DetailEnterContext.Provider value={entry.animate}>
                {shown}
              </DetailEnterContext.Provider>
            </DetailExpandContext.Provider>
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  )
}
