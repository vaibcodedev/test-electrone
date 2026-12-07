/**
 * Visual regressions of the key screens: `npm run visual:base` before a UI change records the baselines,
 * `npm run test:visual` after it shows which screens changed. Both runs use the same data folder and a page clock
 * frozen at the moment of the baseline, so dates and «5 хвилин тому» do not differ. Baselines are local (.visual/),
 * they only catch changes: a screen that was already broken stays «green».
 */
import { expect, test } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { launchVault, type Vault } from '../e2e/fixtures'

const ROOT = resolve('.visual')
const DATA = resolve(ROOT, 'data')
const CLOCK = resolve(ROOT, 'clock.txt')
const BASE = process.env.VISUAL_BASE === '1'

const SCREENS: [name: string, route: string][] = [
  ['home', '/'],
  ['review', '/review'],
  ['ideas', '/ideas'],
  ['note', '/notes?open={notes}'],
  ['bookmarks', '/bookmarks'],
  ['board', '/boards/{boards}'],
  ['component', '/components/{components}'],
  ['clients', '/clients'],
  ['project', '/projects/{projects}'],
  ['finance', '/finance'],
  ['income', '/finance/income'],
  ['expenses', '/finance/expenses'],
  ['job-sites', '/jobs/boards'],
  ['settings', '/settings']
]

const VARIANTS = [
  { name: 'light', theme: 'light', width: 1440, chat: false },
  { name: 'dark', theme: 'dark', width: 1440, chat: false },
  { name: 'narrow-chat', theme: 'light', width: 960, chat: true }
]

let vault: Vault

test.beforeAll(async () => {
  if (BASE) rmSync(DATA, { recursive: true, force: true, maxRetries: 3 })
  else if (!existsSync(CLOCK)) throw new Error('Немає еталонів: спершу npm run visual:base')
  const fresh = !existsSync(DATA)
  mkdirSync(DATA, { recursive: true })
  vault = await launchVault({ userData: DATA })
  if (fresh) {
    const { seed } = await import('../../scripts/seed.mjs')
    await seed(vault.rpcRaw)
    writeFileSync(CLOCK, String(Date.now()))
  }
  // Before the app's own code on a reload: clearing from the old page lost the race with its store writing back.
  await vault.win.addInitScript(() => {
    if (!sessionStorage.getItem('visual-reset')) return
    sessionStorage.removeItem('visual-reset')
    localStorage.clear()
  })
  await vault.win.clock.setFixedTime(Number(readFileSync(CLOCK, 'utf8')))
})

test.afterAll(async () => {
  await vault?.app.close().catch(() => undefined)
})

/** `{boards}` → the id of the first record of `boards.list`. */
async function resolveRoute(route: string): Promise<string> {
  const ns = /\{(\w+)\}/.exec(route)?.[1]
  if (!ns) return route
  const [first] = await vault.rpc<{ id: string }[]>(`${ns}.list`)
  return route.replace(`{${ns}}`, first.id)
}

for (const variant of VARIANTS) {
  test(variant.name, async () => {
    test.setTimeout(180_000)
    const { app, win, rpc, go } = vault
    await rpc('settings.update', { theme: variant.theme })
    await app.evaluate(
      ({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0].setSize(width, 900),
      variant.width
    )
    await go('/')
    // The sidebar remembers opened groups, the chat its panel: every variant starts from a clean interface state.
    await win.evaluate(() => sessionStorage.setItem('visual-reset', '1'))
    await win.reload()
    await win.waitForTimeout(1200)
    if (variant.chat) await win.keyboard.press('Control+J')
    for (const [name, route] of SCREENS) {
      await go(await resolveRoute(route))
      await win.waitForTimeout(900)
      // Not the app's own state: the repository's commit count and time totals that follow the main process clock.
      const volatile = [
        'Комітів у локальних проєктах',
        'за цей тиждень',
        'Облік часу за місяць'
      ].map((label) =>
        win
          .locator('[data-slot=card]')
          .filter({ has: win.getByText(label, { exact: true }) })
          .last()
      )
      await expect.soft(win).toHaveScreenshot(`${variant.name}-${name}.png`, {
        animations: 'disabled',
        mask: volatile,
        maxDiffPixels: 20
      })
    }
    if (variant.chat) await win.keyboard.press('Control+J')
  })
}
