import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { launchVault, type Vault } from './fixtures'

/**
 * Opening a record beside the list draws again only the rows whose «open» state changed (VirtualRow is memo, the
 * pages keep their `render` between renders, `useOpenParam`'s setter is one function): every visible card used to
 * render with each click (100–300 ms). The page header (PageHeader, FilterBar and its controls) is not drawn at all:
 * the pages keep its slots in useMemo and the controls are memo — ~290 components rendered on each switch before.
 * The components that rendered are counted through the React DevTools hook, installed before React loads — so an own
 * launch, not the shared worker app.
 */
test.describe.configure({ mode: 'serial' })

let userData = ''
let vault: Vault

/**
 * Before React: on each commit while `__rowRenders.on`, the keys of the list rows whose components rendered and the
 * number of components that rendered in the page header.
 */
function installHook(): void {
  interface Fiber {
    tag: number
    flags: number
    stateNode: unknown
    child: Fiber | null
    sibling: Fiber | null
    alternate: Fiber | null
  }
  const COMPONENT = new Set([0, 1, 11, 14, 15])
  const noop = (): void => undefined
  const state = { on: false, rows: new Set<string>(), header: 0, commits: 0 }
  const hostOf = (fiber: Fiber): Element | null => {
    for (let f: Fiber | null = fiber; f; f = f.child)
      if (f.tag === 5 && f.stateNode instanceof Element) return f.stateNode
    return null
  }
  const w = window as unknown as Record<string, unknown>
  w.__rowRenders = state
  w.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject(): number {
      return 1
    },
    checkDCE: noop,
    onScheduleFiberRoot: noop,
    onCommitFiberUnmount: noop,
    onPostCommitFiberRoot: noop,
    onCommitFiberRoot(_id: number, root: { current: Fiber }): void {
      if (!state.on) return
      state.commits++
      const stack: Fiber[] = [root.current]
      while (stack.length) {
        const f = stack.pop() as Fiber
        // Rendered in this commit (PerformedWork) or mounted; a subtree that kept its children bailed out whole.
        if (COMPONENT.has(f.tag) && (!f.alternate || f.flags & 1)) {
          const host = hostOf(f)
          const key = host?.closest('[data-row-key]')?.getAttribute('data-row-key')
          if (key) state.rows.add(key)
          if (host?.closest('[data-slot=page-header]')) state.header++
        }
        if (f.sibling) stack.push(f.sibling)
        if (f.child && (!f.alternate || f.alternate.child !== f.child)) stack.push(f.child)
      }
    }
  }
}

test.beforeAll(async () => {
  userData = mkdtempSync(join(tmpdir(), 'vault-e2e-rows-'))
  vault = await launchVault({ userData })
  await vault.rpcRaw('settings.update', { quickAddShortcut: 'CommandOrControl+Alt+Shift+F8' })
  await vault.win.addInitScript(installHook)
  await vault.win.reload()
  await vault.win.waitForFunction(() => typeof (window as { vault?: unknown }).vault === 'object')
})

test.afterAll(async () => {
  await vault?.app.close().catch(() => undefined)
  rmSync(userData, { recursive: true, force: true, maxRetries: 3 })
})

interface Renders {
  on: boolean
  rows: Set<string>
  header: number
}

/** Starts counting what renders from now on. */
async function startCounting(): Promise<void> {
  await vault.win.evaluate(() => {
    const s = (window as unknown as { __rowRenders: Renders }).__rowRenders
    s.rows.clear()
    s.header = 0
    s.on = true
  })
}

/** Stops counting: the rows (keys) and the number of header components that rendered meanwhile. */
async function stopCounting(): Promise<{ rows: string[]; header: number }> {
  return vault.win.evaluate(() => {
    const s = (window as unknown as { __rowRenders: Renders }).__rowRenders
    s.on = false
    return { rows: [...s.rows], header: s.header }
  })
}

/**
 * Clicks the record of `key` and returns the keys of the rows that rendered until it is open and settled, and how
 * many components of the page header did.
 */
async function rendersOpening(key: string): Promise<{ rows: string[]; header: number }> {
  const { win } = vault
  await startCounting()
  // A tile opens by its stretched link; a list row (ListItem) answers a click anywhere.
  const row = win.locator(`main [data-row-key="${key}"]`).first()
  const link = row.locator('[data-card-link]').first()
  if (await link.count()) await link.click()
  else await row.click({ position: { x: 40, y: 14 } })
  await expect(win.locator('main [data-detail-mode]')).toHaveCount(1)
  await expect.poll(() => win.evaluate(() => location.hash)).toContain(`open=${key}`)
  await win.waitForTimeout(800)
  return stopCounting()
}

test('switching the open record re-renders only its old and new rows', async () => {
  test.setTimeout(90_000)
  const { win, go, rpc } = vault
  for (let i = 0; i < 12; i++)
    await rpc('problems.create', { title: `Запис ${i + 1}`, resolved: i % 2 === 0 })
  await go('/problems')
  await expect(win.locator('main [data-row-key]').first()).toBeVisible()
  const keys = await win
    .locator('main [data-row-key]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-row-key') ?? ''))
  expect(keys.length).toBeGreaterThan(6)
  const [a, b, c] = keys
  // Tiles become the list beside the first record: that one mounts every row.
  await rendersOpening(a)
  // From A to B: A loses the mark, B gets it; the rest stay as they were. The header is not drawn at all.
  const ab = await rendersOpening(b)
  expect(ab.rows.sort()).toEqual([a, b].sort())
  expect(ab.header).toBe(0)
  const bc = await rendersOpening(c)
  expect(bc.rows.sort()).toEqual([b, c].sort())
  expect(bc.header).toBe(0)
})

test('the header draws again when a filter changes, not when the open record does', async () => {
  test.setTimeout(60_000)
  const { win, go, rpc } = vault
  for (let i = 0; i < 3; i++) await rpc('notes.create', { title: `Нотатка ${i + 1}` })
  await go('/notes')
  await expect(win.locator('main [data-row-key]').nth(2)).toBeVisible()
  // The counter itself works: typing in the search draws the field (and the toolbar holding it).
  await startCounting()
  await win.locator('[data-page-search]').fill('Запис')
  await win.waitForTimeout(500)
  expect((await stopCounting()).header).toBeGreaterThan(0)
  await win.locator('[data-page-search]').fill('')
  await expect(win.locator('main [data-row-key]').nth(2)).toBeVisible()
  const keys = await win
    .locator('main [data-row-key]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-row-key') ?? ''))
  await rendersOpening(keys[0])
  expect((await rendersOpening(keys[1])).header).toBe(0)
})

test('opening an event over the calendar leaves its header alone', async () => {
  test.setTimeout(60_000)
  const { win, go, rpc } = vault
  const at = new Date()
  at.setHours(10, 0, 0, 0)
  await rpc('events.create', { title: 'Подія для рендерів', startAt: at.getTime() })
  await go('/calendar')
  const chip = win.locator('main button[title*="Подія для рендерів"]').first()
  await expect(chip).toBeVisible()
  await startCounting()
  await chip.click()
  await expect(win.getByRole('dialog', { name: 'Подія' })).toBeVisible()
  await win.waitForTimeout(800)
  expect((await stopCounting()).header).toBe(0)
  await win.keyboard.press('Escape')
  await expect(win.getByRole('dialog', { name: 'Подія' })).toBeHidden()
})
