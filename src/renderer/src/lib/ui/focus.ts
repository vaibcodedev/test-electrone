/**
 * Where keyboard focus goes when the element holding it disappears (docs/design-system.md §17 «Фокус»). Shared by
 * overlays, the record pane, lists and navigation: focus never stays on <body> after an action of the person.
 */

/** Controls of a list row or tile; the card's own link first (useCardLink), then its other buttons. */
const ROW_FOCUSABLE =
  '[data-card-link], button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]'

/** Focus fell out of the page: on <body>, on a removed node or inside an inert (closing) part. */
export function focusLost(): boolean {
  const a = document.activeElement
  return !a || a === document.body || !a.isConnected || !!a.closest('[inert]')
}

/** The element the app is focusing right now (focusIfAble): its tooltip stays closed, the person didn't go there. */
let quiet: Element | null = null
export function isQuietFocus(el: Element): boolean {
  return quiet === el
}

/** `el` can take focus right now (still in the page, not inert): focuses it and says whether it worked. */
export function focusIfAble(el: Element | null | undefined, options?: FocusOptions): boolean {
  if (!(el instanceof HTMLElement) || !el.isConnected || el.closest('[inert]')) return false
  quiet = el
  try {
    el.focus({ preventScroll: true, ...options })
  } finally {
    quiet = null
  }
  return document.activeElement === el
}

/** The main control of a row or tile: its link, else its first button. */
export function rowControl(row: Element | null | undefined): HTMLElement | null {
  if (!row) return null
  const link = row.querySelector<HTMLElement>('[data-card-link]')
  return (
    link ?? (row.matches(ROW_FOCUSABLE) ? (row as HTMLElement) : row.querySelector(ROW_FOCUSABLE))
  )
}

/** The row or tile of a record in a virtual list (`data-row-key`), inside `root` when given. */
export function rowOf(key: string, root: ParentNode = document): HTMLElement | null {
  return root.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(key)}"]`)
}

/**
 * A heading focused by the app, not by the person: no ring (it is tabIndex -1 and never a Tab stop), but a screen
 * reader reads it and the next Tab starts from there.
 */
export function focusHeading(el: Element | null | undefined): boolean {
  // A heading the page didn't mark (a calendar's month) becomes focusable for the app only, never for Tab.
  if (el instanceof HTMLElement && /^H[1-6]$/.test(el.tagName) && !el.hasAttribute('tabindex'))
    el.tabIndex = -1
  return focusIfAble(el, { focusVisible: false } as FocusOptions)
}

/** The page's own heading (PageHeader, a record page's title); a name being edited is a field, not a heading. */
export function pageHeading(): HTMLElement | null {
  // The home page's h1 is for a screen reader only: still the place to start from.
  return (
    document.querySelector<HTMLElement>('main h1:not(.sr-only)') ??
    document.querySelector<HTMLElement>('main h1')
  )
}

/** The title of a record: its name field while editing, its heading while reading (InlineTitle). */
export function recordTitle(root: ParentNode | null | undefined): HTMLElement | null {
  return root?.querySelector<HTMLElement>('[data-record-title]') ?? null
}

/** The record around `el` (a pane, a sheet, a record page): the nearest ancestor holding its edit toggle. */
export function recordScope(el: Element | null | undefined): Element | null {
  for (let n = el?.parentElement; n; n = n.parentElement)
    if (n.querySelector('[data-edit-detail], [data-save]')) return n
  return null
}

/**
 * Where focus returns after a question about the record (or the record's own buttons) went away: the field it came
 * from while the record is still being edited, else the record's «Редагувати».
 */
export function backToRecord(
  from: Element | null | undefined,
  scope: Element | null
): Element | null {
  if (from?.isConnected && from.closest('[data-detail-mode="edit"]')) return from
  return scope?.isConnected ? scope.querySelector('[data-edit-detail]') : null
}

/** A field Esc has just left (the shortcut layer blurs it): the question it raises returns focus there. */
let leftField: HTMLElement | null = null
export function noteLeftField(el: HTMLElement): void {
  leftField = el
}
export function takeLeftField(): HTMLElement | null {
  const el = leftField
  leftField = null
  return el
}

/** The focused element, unless focus is on <body>. */
export function activeElement(): HTMLElement | null {
  const a = document.activeElement
  return a instanceof HTMLElement && a !== document.body ? a : null
}

/**
 * Over the next frames (an overlay closing, a list re-laid, a lazy page loading), once focus is lost — or still on
 * `from`, the element that started it — puts it on what `find` gives (a heading without a ring). Stops when it
 * worked, after `ms`, or on the returned cancel. Focus the person moved elsewhere meanwhile is kept.
 */
export function rescueFocus(
  find: () => Element | null | undefined,
  { ms = 600, from }: { ms?: number; from?: Element | null } = {}
): () => void {
  const until = performance.now() + ms
  let frame = 0
  const tick = (): void => {
    if (focusLost() || (!!from && document.activeElement === from)) {
      const el = find()
      if (el && (/^H[1-6]$/.test(el.tagName) ? focusHeading(el) : focusIfAble(el))) return
    }
    if (performance.now() < until) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

const TABBABLE =
  'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Before the page redraws its content for another period (a calendar month or a review week, by ← / →): the place of
 * the focused control — its day cell, else its order on the page. The returned function, called after the change,
 * puts focus at the same place of the new period if it fell with the old one.
 */
export function holdFocusPlace(root: Element | null = document.querySelector('main')): () => void {
  const active = document.activeElement
  if (!root || !active || active === document.body || !root.contains(active)) return () => {}
  const cells = [...root.querySelectorAll('[role="cell"]')]
  const cell = cells.findIndex((c) => c.contains(active))
  const index = [...root.querySelectorAll(TABBABLE)].indexOf(active)
  return () => {
    rescueFocus(
      () => {
        if (cell >= 0) {
          const now = root.querySelectorAll('[role="cell"]')
          return now[Math.min(cell, now.length - 1)]?.querySelector(TABBABLE)
        }
        const now = root.querySelectorAll(TABBABLE)
        return index < 0 ? null : now[Math.min(index, now.length - 1)]
      },
      { ms: 800 }
    )
  }
}

/* ───────── how the last action came: keyboard or pointer ───────── */

let lastKey = { key: '', at: 0 }
let lastPointer = 0

/** Once per window (AppShell): remembers whether the last action was a key or a pointer. */
export function trackInput(): () => void {
  const onKey = (e: KeyboardEvent): void => {
    lastKey = { key: e.key, at: performance.now() }
  }
  const onPointer = (): void => {
    lastPointer = performance.now()
  }
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('pointerdown', onPointer, true)
  return () => {
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('pointerdown', onPointer, true)
  }
}

/** The last action was a key, not a pointer. */
export function keyboardLast(): boolean {
  return lastKey.at > lastPointer
}

/** Enter (or Space) a moment ago, with no pointer after it: a record opened from the keyboard. */
export function activatedByKey(): boolean {
  return (
    keyboardLast() &&
    (lastKey.key === 'Enter' || lastKey.key === ' ') &&
    performance.now() - lastKey.at < 1500
  )
}
