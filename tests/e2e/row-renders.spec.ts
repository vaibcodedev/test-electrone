import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { launchVault, type Vault } from './fixtures'

/**
 * Opening a record beside the list draws again only the rows whose «open» state changed (VirtualRow is memo, the
 * pages keep their `render` between renders, `useOpenParam`'s setter is one function): every visible card used to
 * render with each click (100–300 ms). The components that rendered are counted through the React DevTools hook,
 * installed before React loads — so an own launch, not the shared worker app.
 */
test.describe.configure({ mode: 'serial' })

let userData = ''
let vault: Vault

/** Before React: on each commit while `__rowRenders.on`, the keys of the list rows whose components rendered. */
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
  const state = { on: false, rows: new Set<string>(), commits: 0 }
  const rowOf = (fiber: Fiber): string | null => {
    for (let f: Fiber | null = fiber; f; f = f.child)
      if (f.tag === 5 && f.stateNode instanceof Element)
        return f.stateNode.closest('[data-row-key]')?.getAttribute('data-row-key') ?? null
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
          const key = rowOf(f)
          if (key) state.rows.add(key)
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

/** Clicks the record of `key` and returns the keys of the rows that rendered until it is open and settled. */
async function rowsRenderedOpening(key: string): Promise<string[]> {
  const { win } = vault
  await win.evaluate(() => {
    const s = (window as unknown as { __rowRenders: { on: boolean; rows: Set<string> } })
      .__rowRenders
    s.rows.clear()
    s.on = true
  })
  // A tile opens by its stretched link; a list row (ListItem) answers a click anywhere.
  const row = win.locator(`main [data-row-key="${key}"]`).first()
  const link = row.locator('[data-card-link]').first()
  if (await link.count()) await link.click()
  else await row.click({ position: { x: 40, y: 14 } })
  await expect(win.locator('main [data-detail-mode]')).toHaveCount(1)
  await expect.poll(() => win.evaluate(() => location.hash)).toContain(`open=${key}`)
  await win.waitForTimeout(800)
  return win.evaluate(() => {
    const s = (window as unknown as { __rowRenders: { on: boolean; rows: Set<string> } })
      .__rowRenders
    s.on = false
    return [...s.rows]
  })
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
  await rowsRenderedOpening(a)
  // From A to B: A loses the mark, B gets it; the rest stay as they were.
  expect((await rowsRenderedOpening(b)).sort()).toEqual([a, b].sort())
  expect((await rowsRenderedOpening(c)).sort()).toEqual([b, c].sort())
})
