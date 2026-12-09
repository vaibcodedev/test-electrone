// Virtualisation audit: every route on the «Багато» set, in each view (tiles / list), scrolled to the end three times.
// Prints, for each: rows in the DOM at open, the most rows seen after scrolling, and the DOM nodes. A route with more
// than 150 rows or 12 000 nodes is flagged: a long list that is not virtualised (docs/ui-audit.md D4).
// Usage: npm run build; VAULT_NO_NOTIFY=1 node scripts/audit-virtual.mjs   (AUDIT_ROUTES=/finance/income,/jobs/interviews)
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const MANY_ROWS = 150
const MANY_NODES = 12_000

const src = readFileSync(resolve('scripts/audit-empty.mjs'), 'utf8')
const found = [...src.slice(src.indexOf('const ROUTES')).matchAll(/'(\/[^']*)'/g)].map((m) => m[1])
const wanted = process.env.AUDIT_ROUTES?.split(',')
const ROUTES = [...new Set(wanted ?? found)]

const app = await electron.launch({
  args: [
    resolve('.'),
    `--user-data-dir=${mkdtempSync(join(tmpdir(), 'vault-virt-'))}`,
    '--vault-sandbox',
    '--vault-sandbox-seed=many'
  ],
  env: { ...process.env, NODE_ENV: 'production', VAULT_NO_NOTIFY: '1', VAULT_FAKE_LINK_META: '1' }
})
const win = await app.firstWindow()
await win.waitForTimeout(8000)
await app.evaluate(({ BrowserWindow }) =>
  BrowserWindow.getAllWindows()[0].setContentSize(1440, 900)
)
const rpc = (p, a) => win.evaluate(([p, a]) => window.vault.rpc(p, a), [p, a])
// The set is filled in the background: wait until it is complete.
for (let i = 0; i < 120; i++) {
  const info = await rpc('sandbox.info')
  if (info.data && !info.data.filling) break
  await win.waitForTimeout(2000)
}

// Whatever looks like a row: list rows, table rows, record cards, stage and vacancy items.
const measure = () =>
  win.evaluate(() => {
    const rows = new Set()
    for (const el of document.querySelectorAll(
      '[data-row-key], tbody tr, [role=row], [data-card=record], [data-slot=card], [data-slot=item]'
    ))
      rows.add(el)
    return { nodes: document.querySelectorAll('*').length, rows: rows.size }
  })
const scrollEnd = () =>
  win.evaluate(() => {
    const els = [...document.querySelectorAll('*')].filter((e) => {
      const s = getComputedStyle(e)
      return /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 40
    })
    els.forEach((e) => (e.scrollTop = e.scrollHeight))
  })

const out = []
for (const route of ROUTES) {
  await win.evaluate((r) => (location.hash = '#' + r), route)
  await win.waitForTimeout(1500)
  const tiles = win.getByRole('radio', { name: 'Плитки' })
  const list = win.getByRole('radio', { name: 'Список' })
  const views = (await tiles.count())
    ? [
        ['плитки', tiles],
        ['список', list]
      ]
    : [['—', null]]
  for (const [name, radio] of views) {
    if (radio) {
      await radio.click().catch(() => {})
      await win.waitForTimeout(900)
    }
    const first = await measure()
    let max = first
    for (let i = 0; i < 3; i++) {
      await scrollEnd()
      await win.waitForTimeout(800)
      const m = await measure()
      max = { nodes: Math.max(max.nodes, m.nodes), rows: Math.max(max.rows, m.rows) }
    }
    out.push({ route, view: name, rows0: first.rows, rowsMax: max.rows, nodes: max.nodes })
  }
}
console.log('route | view | rows at open | max rows after scrolling | max DOM nodes')
for (const r of out) {
  const flag = r.rowsMax > MANY_ROWS || r.nodes > MANY_NODES ? '  <-- MANY' : ''
  console.log(
    `${r.route.padEnd(26)} ${r.view.padEnd(7)} ${String(r.rows0).padStart(4)} ${String(r.rowsMax).padStart(4)} ${String(r.nodes).padStart(6)}${flag}`
  )
}
await app.close()
