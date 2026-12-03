import {
  lazy,
  Suspense,
  useCallback,
  useRef,
  useState,
  type ReactElement,
  type ReactNode
} from 'react'
import { cn } from '@/lib/utils'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Skeleton } from '@/components/ui/skeleton'
import { AI_CHAT_MAX, AI_CHAT_MIN, useUi } from '@/stores/ui-store'
import {
  useChatFocusReturn,
  useChatPresence,
  useLeaveFullOnNavigate
} from '../../hooks/use-chat-layout'

// The shell puts the title-bar toggle next to the layout; it takes both from here.
export { AiChatToggle } from '../ai-chat-toggle'

// The panel's chunk (messages, Markdown, actions) loads on the first Ctrl+J, not on every start.
const AiChatPanel = lazy(() => import('../chat-panel'))

/** The library sets 100% inline; auto lets the flex row of the shell size the group (as in MasterDetail). */
const FILL = { width: 'auto', height: 'auto' } as const

function PanelSkeleton(): ReactElement {
  return (
    <div className="panel flex h-full flex-col gap-3 p-4" aria-busy="true" aria-label="Чат ШІ">
      <Skeleton className="h-6 w-40 rounded-full" />
      <Skeleton className="mt-auto h-24 rounded-2xl" />
    </div>
  )
}

/**
 * The page and the chat side by side (shadcn Resizable): the chat is a paper panel of its own in the sage frame,
 * like the sidebar on the left — it narrows the page instead of covering it, so the page's own record pane stays
 * readable next to it. The page panel stays mounted when the chat opens or closes (no lost scroll or drafts).
 * Width — dragged, remembered; focus — into the chat on open, back where it was on close. Motion — as the record
 * pane's: `animate-pane` in, `animate-pane-out` out (held, inert), then the page widens in a cross-fade.
 */
export function ChatLayout({ children }: { children: ReactNode }): ReactElement {
  const open = useUi((s) => s.aiChatOpen)
  const width = useUi((s) => s.aiChatWidth)
  const setWidth = useUi((s) => s.setAiChatWidth)
  const setOpen = useUi((s) => s.setAiChatOpen)
  const fullNow = useUi((s) => s.aiChatFull) && open
  // Closing resets «На всю сторінку» at once: the leaving chat keeps the place it had, or it dropped from the
  // page's area into the narrow panel for its exit.
  const [wasFull, setWasFull] = useState(fullNow)
  if (open && wasFull !== fullNow) setWasFull(fullNow)
  const root = useRef<HTMLDivElement>(null)
  const closing = useChatPresence(open, root)
  const shown = open || closing
  const full = open ? fullNow : closing && wasFull
  const leave = closing && 'pointer-events-none animate-pane-out'
  const size = useRef(width)
  useChatFocusReturn(open)
  const close = useCallback(() => setOpen(false), [setOpen])
  useLeaveFullOnNavigate()

  const panel = (
    <Suspense fallback={<PanelSkeleton />}>
      <AiChatPanel onClose={close} />
    </Suspense>
  )

  // «На всю сторінку»: the chat lies over the page's area and the page stays mounted under it (drafts, scroll),
  // inert. The panel group never changes in this mode — its chat panel stays in place, empty: taking it out and
  // putting it back left the page at 100% plus the chat, wider than the window, and the sidebar slid off the left
  // edge. The chat's draft and thread live outside React (session.ts), so moving its content loses nothing.
  return (
    <div ref={root} className="relative flex min-h-0 min-w-0 flex-1">
      <ResizablePanelGroup
        orientation="horizontal"
        style={FILL}
        className="min-h-0 min-w-0 flex-1"
        inert={full}
        onLayoutChanged={() => {
          if (open && !full) setWidth(size.current)
        }}
      >
        <ResizablePanel id="page" minSize="360px" className="flex min-h-0 min-w-0 flex-col">
          {children}
        </ResizablePanel>
        {shown && (
          <>
            {/* The 10px gap of the frame is the handle: a thin line shows on hover and focus. */}
            <ResizableHandle
              aria-label="Ширина чату ШІ"
              className="w-2.5 bg-transparent after:inset-y-6 after:rounded-full hover:after:bg-foreground/15 focus-visible:after:bg-ring"
            />
            <ResizablePanel
              id="ai-chat"
              defaultSize={`${width}px`}
              minSize={`${AI_CHAT_MIN}px`}
              maxSize={`${AI_CHAT_MAX}px`}
              groupResizeBehavior="preserve-pixel-size"
              onResize={(s) => {
                size.current = s.inPixels
              }}
              inert={closing || undefined}
              className={cn('flex min-h-0 min-w-0 flex-col', leave || 'animate-pane')}
            >
              {full ? <div className="panel h-full" /> : panel}
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
      {full && (
        // The paper covers the page's area; the chat itself is a centered column — answers and questions
        // spread to both edges of a wide window and its lines ran ~1 500px long.
        <div
          inert={closing || undefined}
          className={cn('panel absolute inset-0 flex min-h-0 min-w-0 justify-center', leave)}
        >
          <div className="flex h-full min-h-0 w-full max-w-4xl min-w-0 flex-col">{panel}</div>
        </div>
      )}
    </div>
  )
}
