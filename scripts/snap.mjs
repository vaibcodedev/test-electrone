/**
 * Launches the built app (out/) with an isolated user-data dir and screenshots routes.
 * Usage: node scripts/snap.mjs [outDir] [route...]   e.g. node scripts/snap.mjs shots / /ideas
 * Env: SNAP_THEME=dark|light, SNAP_SEED=1 to create demo data first, SNAP_SCROLL=1 to add `<name>_end.png` (page
 * scrolled to the bottom; SNAP_SCROLL=3 — shots at a third, two thirds and the end), SNAP_SANDBOX=1 to open «Тестовий режим»
 * (its data goes to `${userData}-sandbox`, removed afterwards), SNAP_MONSTERS=1 to add records at the limits,
 * SNAP_WIDTH=960 / SNAP_HEIGHT=768 for the window size, SNAP_CHAT=1 to open the AI chat panel (Ctrl+J), SNAP_SET=demo|states|many
 * (with SNAP_SANDBOX=1) to fill the test database with a «Тестовий режим» data set first.
 */
import { _electron as electron } from 'playwright-core'
import { mkdirSync, mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const [outDir = 'shots', ...routes] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })
const userData = process.env.SNAP_USER_DATA ?? mkdtempSync(join(tmpdir(), 'vault-snap-'))

// SNAP_EXE=dist/win-unpacked/Vault.exe tests the packaged build instead of out/ — only one packaged without
// `electronFuses` (electron-builder.yml): Playwright attaches through --inspect, which the fused Vault.exe ignores.
const app = await electron.launch({
  ...(process.env.SNAP_EXE ? { executablePath: resolve(process.env.SNAP_EXE) } : {}),
  args: [
    ...(process.env.SNAP_EXE ? [] : [resolve('.')]),
    `--user-data-dir=${userData}`,
    ...(process.env.SNAP_SANDBOX ? ['--vault-sandbox'] : [])
  ],
  env: { ...process.env, NODE_ENV: 'production', VAULT_NO_NOTIFY: '1', VAULT_FAKE_LINK_META: '1' }
})
const HEIGHT = Number(process.env.SNAP_HEIGHT ?? 900)
const errors = []
const win = await app.firstWindow()
win.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
win.on('pageerror', (e) => errors.push(String(e.stack || e)))
await win
  .setViewportSize({ width: Number(process.env.SNAP_WIDTH ?? 1440), height: HEIGHT })
  .catch(() => {})
await app.evaluate(
  ({ BrowserWindow }, [width, height]) => {
    const w =
      BrowserWindow.getAllWindows().find((x) => x.isVisible()) ?? BrowserWindow.getAllWindows()[0]
    w.setSize(width, height)
    w.show()
  },
  [Number(process.env.SNAP_WIDTH ?? 1440), HEIGHT]
)
await win.waitForLoadState('domcontentloaded')
if (process.env.SNAP_CHAT) await win.keyboard.press('Control+J')

const rpc = (path, arg) => win.evaluate(([p, a]) => window.vault.rpc(p, a), [path, arg])

if (process.env.SNAP_THEME) await rpc('settings.update', { theme: process.env.SNAP_THEME })
if (process.env.SNAP_SEED) {
  const { seed } = await import('./seed.mjs')
  await seed(rpc)
}
if (process.env.SNAP_SET) {
  const r = await win.evaluate((set) => window.vault.rpc('sandbox.fill', set), process.env.SNAP_SET)
  console.log(r.ok ? `set ${process.env.SNAP_SET}: ${r.data.created} records` : `set: ${r.error}`)
}
// SNAP_MONSTERS=1: records at the limits on top (long names, the biggest sums, long histories) — scripts/fixtures.mjs.
if (process.env.SNAP_MONSTERS) {
  const { makeRpc, seedMonsters } = await import('./fixtures.mjs')
  await seedMonsters(makeRpc(rpc, 'monsters'))
}

/** Replaces {board} {project} {client} {component} {checklist} {moodboard} {platform} … with real ids. */
async function resolveRoute(route) {
  const lookups = {
    board: ['boards.list'],
    project: ['projects.list'],
    client: ['clients.list'],
    component: ['components.list'],
    checklist: ['checklists.list', { kind: 'run' }],
    moodboard: ['moodboards.list'],
    idea: ['ideas.list'],
    claude: ['claude.list'],
    snippet: ['snippets.list'],
    library: ['libraries.list'],
    card: ['cards.due', { from: 0, to: 9e15 }],
    word: ['english.list'],
    question: ['jobs.questions'],
    debt: ['debts.list'],
    finplan: ['plans.list'],
    // Upwork has the seeded proposals, credits and stats.
    platform: ['platforms.list', undefined, (xs) => xs.find((x) => x.kind === 'upwork') ?? xs[0]]
  }
  let out = route
  for (const [token, [path, arg, pick = (xs) => xs[0]]] of Object.entries(lookups)) {
    if (!out.includes(`{${token}}`)) continue
    const r = await rpc(path, arg)
    const hit = r.ok ? pick(r.data) : undefined
    out = out.replace(`{${token}}`, hit ? hit.id : 'missing')
  }
  return out
}

for (const raw of routes.length ? routes : ['/']) {
  const route = await resolveRoute(raw)
  await win.evaluate((r) => (window.location.hash = '#' + r), route)
  await win.waitForTimeout(1200)
  const name = raw.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'
  await win.screenshot({ path: join(outDir, `${name}.png`) })
  console.log('shot', name)
  // SNAP_SCROLL=1: also the end of a long page (the tallest scroller scrolled to the bottom).
  // SNAP_SCROLL=1: also the end of a long page (the tallest scroller scrolled to the bottom); SNAP_SCROLL=3 — three
  // shots down the page (a third, two thirds, the end), for long record panes.
  const steps = Number(process.env.SNAP_SCROLL ?? 0)
  for (let i = 1; i <= steps; i++) {
    const scrolled = await win.evaluate((part) => {
      const all = [...document.querySelectorAll('*')].filter(
        (el) =>
          el.scrollHeight > el.clientHeight + 40 &&
          /(auto|scroll)/.test(getComputedStyle(el).overflowY)
      )
      const tallest = all.sort((a, b) => b.scrollHeight - a.scrollHeight)[0]
      if (!tallest) return false
      tallest.scrollTop = (tallest.scrollHeight - tallest.clientHeight) * part
      return true
    }, i / steps)
    if (!scrolled) break
    await win.waitForTimeout(600)
    const suffix = i === steps ? 'end' : `${i}`
    await win.screenshot({ path: join(outDir, `${name}_${suffix}.png`) })
    console.log('shot', `${name}_${suffix}`)
  }
}
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'))
await app.close()
if (process.env.SNAP_SANDBOX)
  rmSync(`${userData}-sandbox`, { recursive: true, force: true, maxRetries: 3 })
