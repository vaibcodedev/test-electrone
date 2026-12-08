import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import type { BackFit } from '../back-link'

/** The flex gap of the header row (gap-2). */
const GAP_PX = 8
/** Between the way back and the pins: its wrapper's mr-2 + the lead's gap-2. */
const BACK_GAP_PX = 16
/** The parent record after «← Проєкти» is shown only with this much of its name (≈ 8 letters), never as «К…». */
const TRAIL_MIN_PX = 64

type Box = RefObject<HTMLDivElement | null>

export interface HeaderFit {
  /** The module's actions take a second row of their own. */
  below: boolean
  /** How much of the way back (BackLink) is shown. */
  back: BackFit
}

const FULL: HeaderFit = { below: false, back: 'full' }

/** Natural widths of the way back's parts, read while they are shown (hidden, they can't be measured). */
interface BackWidths {
  key: string | undefined
  /** «← Проєкти». */
  label: number
  /** From the end of the label to the end of the parent's whole name (separator included). */
  trail: number
  /** The separator and its gaps before the parent's name. */
  sep: number
}

interface Parts {
  row: HTMLElement | null
  lead: HTMLElement | null
  back: HTMLElement | null
  extras: HTMLElement | null
  end: HTMLElement | null
}

/** What is on screen (state would be stale in the observer) and the way back's remembered widths. */
interface Memo {
  shown: HeaderFit
  widths: BackWidths
}

const width = (el: Element | null | undefined): number => el?.getBoundingClientRect().width ?? 0

const partsOf = (row: Box, lead: Box, back: Box, extras: Box, end: Box): Parts => ({
  row: row.current,
  lead: lead.current,
  back: back.current,
  extras: extras.current,
  end: end.current
})

/** The new answer when it differs from what is shown (and remembers it), otherwise null. */
function refit(parts: Parts, memo: Memo): HeaderFit | null {
  const next = measureFit(parts, memo.shown, memo.widths)
  if (next.below === memo.shown.below && next.back === memo.shown.back) return null
  memo.shown = next
  return next
}

/** The answer for the row as laid out now; `shown` — what is on screen, `w` — remembered widths (updated here). */
function measureFit(p: Parts, shown: HeaderFit, w: BackWidths): HeaderFit {
  if (!p.row) return FULL
  const nav = p.back?.querySelector<HTMLElement>('[data-back-key]')
  const hasTrail = nav?.dataset.backTrail !== undefined
  if (nav) {
    if (nav.dataset.backKey !== w.key) {
      // Another label or parent: its widths are read at full size first (one extra layout, no paint between).
      if (shown.back !== 'full') return { ...shown, back: 'full' }
      Object.assign(w, { key: nav.dataset.backKey, label: 0, trail: 0, sep: 0 })
    }
    const item = nav.querySelector('[data-back-item]')
    if (shown.back !== 'icon') w.label = width(item)
    const parent = nav.querySelector<HTMLElement>('[data-back-trail-link]')
    if (shown.back === 'full' && parent && item) {
      w.sep = parent.getBoundingClientRect().left - item.getBoundingClientRect().right
      w.trail = w.sep + parent.scrollWidth
    }
  }
  // The way back at the width it asks for: a long parent name is content with its first 64px.
  const want = nav
    ? w.label + (hasTrail ? Math.min(w.trail, w.sep + TRAIL_MIN_PX) : 0) + BACK_GAP_PX
    : 0
  const pins = width(p.lead?.lastElementChild)
  const actions = width(p.extras)
  const rest = width(p.end)
  const total = p.row.clientWidth + 0.5
  const below = actions > 0 && want + pins + actions + rest + 3 * GAP_PX > total
  if (!nav) return { below, back: 'full' }
  // What is left for the way back beside everything else in its row.
  const room = total - rest - 2 * GAP_PX - (actions > 0 && !below ? actions + GAP_PX : 0) - pins
  if (room >= want) return { below, back: 'full' }
  if (room >= w.label + BACK_GAP_PX) return { below, back: hasTrail ? 'label' : 'full' }
  return { below, back: 'icon' }
}

/**
 * What fits the record header's one row (RecordActions): lead (the way back, pin, favourite) · module actions ·
 * end (trash, «Редагувати» / «Скасувати»·«Зберегти», ✕).
 * First the actions move to a second row of their own when they don't fit at their natural width beside the lead and
 * the end. A fixed breakpoint either squeezed them into a column (two buttons stacked in a sheet just over it) or
 * moved them down with room to spare. Then, when even the lead and the end don't fit, the way back gives way: the
 * parent record goes (shown only with ≥ 64px of its name), then the word — the arrow stays. Squeezed instead, the link
 * slid under the pin at 960 with the AI chat, and the client's name shrank to one letter.
 * Every part is measured at its natural width (the end never grows, the actions sit in a `w-max` box, the way back's
 * widths are remembered while shown), so the answer never flips the layout back and forth. The observer's first
 * report comes after layout and before the first paint, and flushSync applies it in that frame; a new label (the
 * same page opened for another record) shows in full once to be measured.
 * `hasExtra` / `hasBack` — which boxes exist (watched anew when they change). Returns the answer and the refs for the
 * row, the lead, the way back's box, the actions' box and the end.
 */
export function useHeaderFit(
  hasExtra: boolean,
  hasBack: boolean
): [HeaderFit, Box, Box, Box, Box, Box] {
  const row = useRef<HTMLDivElement>(null)
  const lead = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const extras = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<HeaderFit>(FULL)
  const memo = useRef<Memo>({ shown: FULL, widths: { key: undefined, label: 0, trail: 0, sep: 0 } })

  // The boxes to watch come and go with the actions and the way back.
  useLayoutEffect(() => {
    const parts = partsOf(row, lead, back, extras, end)
    const apply = (): void => {
      const next = refit(parts, memo.current)
      if (next) flushSync(() => setFit(next))
    }
    const sizes = new ResizeObserver(apply)
    for (const el of Object.values(parts)) if (el) sizes.observe(el)
    // A new label changes no size while only the arrow shows: the way back's key is watched too.
    const labels = new MutationObserver(apply)
    if (parts.back)
      labels.observe(parts.back, {
        subtree: true,
        attributes: true,
        attributeFilter: ['data-back-key']
      })
    return () => {
      sizes.disconnect()
      labels.disconnect()
    }
  }, [hasExtra, hasBack])

  return [fit, row, lead, back, extras, end]
}
