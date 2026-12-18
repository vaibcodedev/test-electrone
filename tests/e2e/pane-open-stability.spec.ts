import type { ElectronApplication, Page } from '@playwright/test'
import { expect, resizeWindow, test, uid } from './fixtures'

/**
 * A record opened beside the list (DetailPane in MasterDetail) stands still from its first frame: nothing in it moves
 * as the rest of its data comes in (the aside's links, mentions and files, a section's rows), and another record
 * clicked beside it takes its place without the pane sliding in again. scripts/audit-pane-open.mjs measures the same
 * on every section; this keeps the shared mechanisms honest on two of them.
 */

/** A box of a part of the record, relative to the record's card: [x, y, width, height]. */
type Box = [number, number, number, number]
interface Frame {
  t: number
  /** The pane element on screen (a number per element): a new one is another record. */
  pane: number
  /** The card against its panel (the entry motion moves it). */
  card: Box | null
  boxes: Record<string, Box>
}

/** Installed in the page: every frame from the next pointer down, until `__paneFrames.stop()`. */
function installSampler(): void {
  const ids = new WeakMap<Element, number>()
  let next = 1
  const idOf = (el: Element | null): number => {
    if (!el) return 0
    if (!ids.has(el)) ids.set(el, next++)
    return ids.get(el) ?? 0
  }
  const rel = (el: Element, to: DOMRect): Box => {
    const r = el.getBoundingClientRect()
    return [r.left - to.left, r.top - to.top, r.width, r.height]
  }
  const sample = (t: number): Frame => {
    const pane = document.querySelector('main [data-detail-mode]')
    const boxes: Record<string, Box> = {}
    if (!pane) return { t, pane: 0, card: null, boxes }
    const at = pane.getBoundingClientRect()
    const parts: Record<string, Element | null> = {
      title: pane.querySelector('[data-record-title]'),
      chips: pane.querySelector('[role=group][aria-label="Властивості"]'),
      editor: pane.querySelector('[data-detail-body] .cm-editor')
    }
    for (const [k, el] of Object.entries(parts)) if (el) boxes[k] = rel(el, at)
    // The aside's sections one by one, named by their first words.
    for (const s of pane.querySelector('aside')?.firstElementChild?.children ?? [])
      boxes[`aside:${(s.textContent ?? '').trim().slice(0, 12)}`] ??= rel(s, at)
    const holder = pane.closest('[data-slot=resizable-panel]')
    return {
      t,
      pane: idOf(pane),
      card: holder ? rel(pane, holder.getBoundingClientRect()) : null,
      boxes
    }
  }
  const state = { frames: [] as Frame[], running: true, down: null as number | null }
  addEventListener('pointerdown', () => (state.down ??= performance.now()), {
    capture: true,
    once: true
  })
  // After each frame is painted (a task posted from its rAF): in the rAF the layout is still the one before that
  // frame's ResizeObserver callbacks.
  const after = new MessageChannel()
  after.port1.onmessage = (): void => {
    if (state.down !== null) state.frames.push(sample(performance.now() - state.down))
  }
  const tick = (): void => {
    if (!state.running) return
    after.port2.postMessage(0)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  const before = sample(0).pane
  Object.assign(window, {
    __paneFrames: {
      stop: (): { frames: Frame[]; before: number } => {
        state.running = false
        return { frames: state.frames, before }
      }
    }
  })
}

/** Clicks a record of the list and returns the frames of the record that came (from its first one). */
async function openFrames(win: Page, id: string): Promise<Frame[]> {
  await win.evaluate(installSampler)
  // A tile's stretched link; a row beside an open record (ListItem) answers a click anywhere: near its start.
  const row = win.locator(`main [data-row-key="${id}"]`).first()
  const link = row.locator('[data-card-link]').first()
  await ((await link.count()) ? link.click() : row.click({ position: { x: 40, y: 14 } }))
  await expect(win.locator('main [data-detail-mode]')).toBeVisible()
  // The record's own reads, then the aside's (each held 150 ms in main), have all landed by now.
  await win.waitForTimeout(900)
  const { frames, before } = await win.evaluate(() =>
    (
      window as unknown as { __paneFrames: { stop: () => { frames: Frame[]; before: number } } }
    ).__paneFrames.stop()
  )
  const first = frames.findIndex((f) => f.pane && f.pane !== before)
  expect(first, 'the record came').toBeGreaterThanOrEqual(0)
  return frames.slice(first)
}

/** The largest move of any part between two frames after it came: «part Δ». */
function worstMove(frames: Frame[]): { part: string; delta: number } {
  let worst = { part: '', delta: 0 }
  const last = new Map<string, Box>()
  for (const f of frames)
    for (const [part, box] of Object.entries(f.boxes)) {
      const prev = last.get(part)
      if (prev) {
        // Position always; size only for the parts whose own size is the jump (a section grows at its end).
        const sides = part.startsWith('aside:') ? [0, 1] : [0, 1, 2, 3]
        const delta = Math.max(...sides.map((i) => Math.abs(box[i] - prev[i])))
        if (delta > worst.delta) worst = { part, delta }
      }
      last.set(part, box)
    }
  return worst
}

/** Every read waits `ms` in main (the aside's sections then come well after the record), until the undo. */
async function slowReads(app: ElectronApplication, ms: number): Promise<() => Promise<void>> {
  await app.evaluate(({ ipcMain }, delay) => {
    const map = (
      ipcMain as unknown as { _invokeHandlers: Map<string, (...a: unknown[]) => unknown> }
    )._invokeHandlers
    const orig = map.get('vault:rpc')
    if (!orig) return
    Object.assign(globalThis, { __paneRpc: orig })
    map.set('vault:rpc', async (...args: unknown[]) => {
      await new Promise((r) => setTimeout(r, delay))
      return orig(...args)
    })
  }, ms)
  return () =>
    app.evaluate(({ ipcMain }) => {
      const orig = (globalThis as { __paneRpc?: (...a: unknown[]) => unknown }).__paneRpc
      const map = (ipcMain as unknown as { _invokeHandlers: Map<string, unknown> })._invokeHandlers
      if (orig) map.set('vault:rpc', orig)
    })
}

for (const section of [
  { route: '/notes', ns: 'notes', type: 'note', make: { body: 'Текст нотатки\n\n- пункт' } },
  {
    route: '/problems',
    ns: 'problems',
    type: 'problem',
    make: { resolved: false, solution: 'Рішення', cause: 'Причина' }
  }
] as const)
  test(`${section.route}: a record stands still from its first frame, open and switched to`, async ({
    vault
  }) => {
    const { app, win, rpc, go } = vault
    // Wide enough for the aside beside the body, where a section growing moves the ones under it in view.
    await resizeWindow(app, win, 1920, 1080)
    const name = uid()
    const [a, b] = [
      await rpc(`${section.ns}.create`, { title: `Стійкий А ${name}`, ...section.make }),
      await rpc(`${section.ns}.create`, { title: `Стійкий Б ${name}`, ...section.make })
    ]
    const target = await rpc('snippets.create', { title: `Звʼязок ${name}`, code: 'x' })
    for (const r of [a, b])
      await rpc('links.create', {
        fromType: section.type,
        fromId: r.id,
        toType: 'snippet',
        toId: target.id
      })
    await go(section.route)
    await expect(win.locator(`main [data-row-key="${a.id}"]`)).toBeVisible()
    const restore = await slowReads(app, 150)
    try {
      const opened = await openFrames(win, a.id)
      expect(worstMove(opened).delta, JSON.stringify(worstMove(opened))).toBeLessThanOrEqual(1)
      // The aside's loading sections did come (they are in the frames), together with the dates.
      expect(Object.keys(opened.at(-1)?.boxes ?? {}).some((k) => k.startsWith('aside:Зв'))).toBe(
        true
      )

      const switched = await openFrames(win, b.id)
      expect(worstMove(switched).delta, JSON.stringify(worstMove(switched))).toBeLessThanOrEqual(1)
      // B takes A's place: the card stays where it is, no second slide-in.
      const xs = switched.flatMap((f) => (f.card ? [f.card[0]] : []))
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(1)
    } finally {
      await restore()
    }
  })
