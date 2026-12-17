// UI audit: the visible distance from a label to its content (docs/design-system.md §8 «Підпис → значення»). Opens the
// first records of every list of the «Усі стани» set, finds labels (FieldLabel, Section titles, SectionLabel, h3,
// stat labels) and the first content under each, and measures from the screenshot's pixels: the label's baseline
// (last dense ink row, descenders skipped) → the first ink row of the content (cap top of the text, or the edge of a
// framed block). Prints a table grouped by label → content kind; edit mode also reports the box gap (must be 8px).
// Targets: a label → its value K (12.8 at 125%: 8px between the boxes + the label's line under its baseline), a
// record page's Section title (h2) → its content S; a section title over a group of fields is a heading, not checked.
// Usage: npm run build; node scripts/audit-label-gap.mjs <outDir> [light|dark]
// Env: AUDIT_ROUTES=/claude,/ideas (only these lists), AUDIT_RECORDS=2 (records per list), AUDIT_EDIT=/claude,/notes
// (lists whose first record is measured in edit mode too), AUDIT_K=12.8 / AUDIT_S=17.6 (targets: view groups off by
// more than 1px are marked ✗), AUDIT_SHOTS=1 (save every measured region), AUDIT_HTML=1 (the content's markup in the
// JSON report).
import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { _electron: electron } = require('playwright-core')

const out = process.argv[2] ?? 'label-gap'
const theme = process.argv[3] ?? 'light'
const K = Number(process.env.AUDIT_K ?? 12.8)
const S = Number(process.env.AUDIT_S ?? 17.6)
const perList = Number(process.env.AUDIT_RECORDS ?? 2)
const shots = !!process.env.AUDIT_SHOTS
mkdirSync(out, { recursive: true })

const LISTS = [
  '/ideas',
  '/checklists',
  '/freelance',
  '/freelance/templates',
  '/freelance/portfolio',
  '/freelance/flags',
  '/freelance/goals',
  '/finance/income',
  '/finance/expenses',
  '/finance/withdrawals',
  '/clients',
  '/notes',
  '/claude',
  '/snippets',
  '/components',
  '/libraries',
  '/problems',
  '/designs',
  '/bookmarks',
  '/english',
  '/jobs',
  '/jobs/applications',
  '/jobs/interviews',
  '/jobs/companies',
  '/jobs/resumes',
  '/jobs/questions',
  '/jobs/boards',
  '/dev'
]
const ROUTES = process.env.AUDIT_ROUTES ? process.env.AUDIT_ROUTES.split(',') : LISTS
const EDIT = (
  process.env.AUDIT_EDIT ?? '/claude,/ideas,/notes,/snippets,/problems,/jobs/companies'
).split(',')

const app = await electron.launch({
  executablePath: require('electron'),
  args: [
    resolve('.'),
    `--user-data-dir=${mkdtempSync(join(tmpdir(), 'vault-gap-'))}`,
    '--vault-sandbox',
    '--vault-sandbox-seed=states'
  ],
  env: { ...process.env, NODE_ENV: 'production', VAULT_NO_NOTIFY: '1', VAULT_FAKE_LINK_META: '1' }
})
const win = await app.firstWindow()
await win.waitForLoadState('domcontentloaded')
await win.waitForFunction(() => !!window.vault && !document.getElementById('splash'), null, {
  timeout: 60000
})
await win.evaluate((t) => window.vault.rpc('settings.update', { theme: t }), theme)
await app.evaluate(({ BrowserWindow }) =>
  BrowserWindow.getAllWindows()[0].setContentSize(1366, 768)
)
await win.waitForTimeout(800)
const dpr = await win.evaluate(() => devicePixelRatio)

/** In the page: label → content pairs inside the open record, each tagged with `data-gap-pair`. */
function collect(html) {
  const scopes = [...document.querySelectorAll('[data-detail-mode]')]
  const scope = scopes.pop()
  if (!scope) return []
  const root = scope.getBoundingClientRect().width ? scope : scope.parentElement
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'
  }
  const kindOfLabel = (l) => {
    if (l.dataset.slot === 'field-label')
      return l.closest('[data-has-content]') ? 'MarkdownField' : 'Field'
    if (l.dataset.slot === 'card-description') return 'StatTile'
    if (l.tagName === 'H2' && l.closest('section')) return 'Section'
    if (l.tagName === 'H3' && l.closest('section')) return 'Section(label)'
    if (l.tagName === 'H3' && l.classList.contains('text-caption')) return 'SectionLabel'
    return l.tagName.toLowerCase()
  }
  const kindOfContent = (c) => {
    // A title over a group of fields: the content starts with another label.
    if (c.matches('[data-slot=field]') || c.querySelector(':scope > [data-slot=field]'))
      return 'field'
    const prose = c.matches('.prose-vault') ? c : c.querySelector('.prose-vault')
    if (prose) return `md:${prose.firstElementChild?.tagName.toLowerCase() ?? '?'}`
    const first = c.matches('[data-slot]') ? c : c.querySelector('[data-slot]')
    const tag = c.matches('textarea,input') ? c : c.querySelector('textarea,input')
    if (tag && (!first || first.contains(tag) || tag === first)) return tag.tagName.toLowerCase()
    if (first) return first.dataset.slot
    return c.tagName.toLowerCase()
  }
  const labels = root.querySelectorAll(
    '[data-slot=field-label], section h2, h3, [data-slot=card-description]'
  )
  const res = []
  let n = 0
  for (const l of labels) {
    // A heading inside a text («## Деталі») is the text itself, not a label.
    if (!visible(l) || l.closest('.prose-vault, [role=dialog] [role=dialog]')) continue
    const lr = l.getBoundingClientRect()
    let content = null
    // The content belongs to the label's own block: an empty section must not pair its title with the next one.
    const own = l.closest('section, [data-slot=field], [data-has-content], [data-slot=card]')
    for (
      let el = l, i = 0;
      el && el !== root && el !== own && i < 4 && !content;
      el = el.parentElement, i++
    )
      for (let s = el.nextElementSibling; s; s = s.nextElementSibling)
        if (visible(s) && s.getBoundingClientRect().top >= lr.bottom - 2) {
          content = s
          break
        }
    if (!content) continue
    const id = String(n++)
    l.dataset.gapPair = `${id}-l`
    content.dataset.gapPair = `${id}-c`
    res.push({
      id,
      label: (l.textContent ?? '').trim().slice(0, 30),
      group: `${kindOfLabel(l)} → ${kindOfContent(content)}`,
      html: html
        ? content.outerHTML
            .replace(/ class="[^"]*"/g, (m) => m.slice(0, 90) + (m.length > 90 ? '…"' : ''))
            .slice(0, 700)
        : undefined
    })
  }
  return res
}

/** In the page: decode the PNG of the region and find the label's baseline and the content's first ink row. */
async function analyze({ b64, clip, lr, cr, xmax, dpr }) {
  const img = new Image()
  img.src = `data:image/png;base64,${b64}`
  await img.decode()
  const cv = document.createElement('canvas')
  cv.width = img.width
  cv.height = img.height
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  const { data, width, height } = ctx.getImageData(0, 0, cv.width, cv.height)
  const at = (x, y) => {
    const i = (y * width + x) * 4
    return [data[i], data[i + 1], data[i + 2]]
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  // CSS rect → device pixel range inside the clip.
  const box = (r) => ({
    x0: Math.max(0, Math.round((r.left - clip.x) * dpr)),
    x1: Math.min(width, Math.round((r.right - clip.x) * dpr)),
    y0: Math.max(0, Math.round((r.top - clip.y) * dpr)),
    y1: Math.min(height, Math.round((r.bottom - clip.y) * dpr))
  })
  const L = box(lr)
  // Background: the most common colour in the label box.
  const tally = new Map()
  for (let y = L.y0; y < L.y1; y++)
    for (let x = L.x0; x < L.x1; x++) {
      const p = at(x, y)
      const k = p.map((v) => v >> 3).join()
      const t = tally.get(k)
      if (t) t.n++
      else tally.set(k, { n: 1, p })
    }
  const bg = [...tally.values()].sort((a, b) => b.n - a.n)[0]?.p ?? [255, 255, 255]
  let maxD = 0
  for (let y = L.y0; y < L.y1; y++)
    for (let x = L.x0; x < L.x1; x++) maxD = Math.max(maxD, dist(at(x, y), bg))
  if (maxD < 30) return { error: 'label: no ink' }
  const rowsL = []
  for (let y = L.y0; y < L.y1; y++) {
    let c = 0
    for (let x = L.x0; x < L.x1; x++) if (dist(at(x, y), bg) > maxD * 0.45) c++
    rowsL.push([y, c])
  }
  const peak = Math.max(...rowsL.map(([, c]) => c))
  // Baseline: the last row that is dense; descenders («р», «у») are a stem or two.
  const base = rowsL.filter(([, c]) => c >= peak * 0.4).pop()[0]
  // Content: from under the label to 80px down, at most 500px wide.
  const C = box({
    left: cr.left,
    right: Math.min(cr.right, cr.left + 500, xmax),
    top: Math.max(cr.top - 4, lr.bottom),
    bottom: Math.min(cr.bottom, lr.bottom + 80)
  })
  // A row of ink: text at least 4 device px wide (the tops of capitals; a lone ascender stem of «h», «l», «/» is
  // thinner), or a faint fill or hairline at least 12px wide (a chip, a card, a frame: a framed value starts there;
  // the top row of a pill is short). Text without capitals («немає активних») starts lower, at its x-height.
  let first = null
  for (let y = Math.max(C.y0, base + 1); y < C.y1 && first === null; y++) {
    let text = 0
    let fill = 0
    for (let x = C.x0; x < C.x1; x++) {
      const d = dist(at(x, y), bg)
      if (d > 48) text++
      if (d > 8) fill++
    }
    if (text >= 4 || fill >= 12) first = y
  }
  if (first === null) return { error: 'content: no ink' }
  return { gap: (first - base - 1) / dpr }
}

const results = []
const measure = async (route, mode, rec) => {
  const pairs = await win.evaluate(collect, !!process.env.AUDIT_HTML)
  for (const p of pairs) {
    const rects = await win.evaluate((id) => {
      const l = document.querySelector(`[data-gap-pair="${id}-l"]`)
      const c = document.querySelector(`[data-gap-pair="${id}-c"]`)
      if (!l || !c) return null
      l.scrollIntoView({ block: 'center' })
      // A control beside the label («Зв’язати», the Markdown mode switch) hangs over the content's top: only the
      // columns left of it count.
      const lr0 = l.getBoundingClientRect()
      let xmax = 1e6
      for (let a = l, i = 0; a && i < 4; a = a.parentElement, i++)
        for (const sib of a.parentElement?.children ?? []) {
          if (sib.contains(l)) continue
          const r = sib.getBoundingClientRect()
          if (r.width > 0 && r.top < lr0.bottom && r.left > lr0.right)
            xmax = Math.min(xmax, r.left - 1)
        }
      const j = (r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })
      return { lr: j(l.getBoundingClientRect()), cr: j(c.getBoundingClientRect()), xmax }
    }, p.id)
    if (!rects) continue
    const { lr, cr, xmax } = rects
    const vw = await win.evaluate(() => [innerWidth, innerHeight])
    const clip = {
      x: Math.max(0, Math.floor(Math.min(lr.left, cr.left))),
      y: Math.max(0, Math.floor(lr.top)),
      width: 0,
      height: 0
    }
    clip.width =
      Math.min(vw[0], Math.ceil(Math.max(lr.right, Math.min(cr.right, cr.left + 500)))) - clip.x
    clip.height = Math.min(vw[1], Math.ceil(Math.min(cr.bottom, lr.bottom + 80))) - clip.y
    if (clip.width < 4 || clip.height < 4) continue
    const png = await win.screenshot({ clip, animations: 'disabled' })
    const name = `${route.replace(/\W+/g, '_')}-${rec}-${mode}-${p.id}.png`
    if (shots) writeFileSync(join(out, name), png)
    const r = await win.evaluate(analyze, { b64: png.toString('base64'), clip, lr, cr, xmax, dpr })
    const boxGap = Math.round((cr.top - lr.bottom) * 10) / 10
    results.push({ route, rec, mode, ...p, boxGap, ...r })
  }
  await win.evaluate(() =>
    document.querySelectorAll('[data-gap-pair]').forEach((e) => delete e.dataset.gapPair)
  )
}

const goTo = async (route) => {
  await win.evaluate((h) => (location.hash = `#${h}`), route)
  await win.waitForTimeout(900)
}
/** Opens the i-th record of the list: a row, or else a card (boards, résumés, projects) that opens one. */
const open = async (route, i) => {
  const rows = win.locator('[data-slot=page] [data-row-key]')
  const n = await rows.count()
  if (n > i) {
    await rows
      .nth(i)
      .click({ timeout: 3000 })
      .catch(() => {})
    await win.waitForTimeout(1000)
    return (await win.locator('[data-detail-mode]').count()) > 0
  }
  if (n) return false
  const cards = win.locator('main [data-slot=card]:not(:has([data-slot=card]))')
  let opened = 0
  for (let j = 0; j < Math.min(await cards.count(), 8); j++) {
    await cards
      .nth(j)
      .click({ timeout: 3000 })
      .catch(() => {})
    await win.waitForTimeout(1000)
    if (await win.locator('[data-detail-mode]').count()) {
      if (opened++ === i) return true
    }
    await win.keyboard.press('Escape')
    await goTo(route)
  }
  return false
}

for (const route of ROUTES) {
  for (let i = 0; i < perList; i++) {
    await goTo(route)
    if (!(await open(route, i))) continue
    await measure(route, 'view', i)
    if (i === 0 && EDIT.includes(route)) {
      await win.keyboard.press('e')
      await win.waitForTimeout(700)
      if (await win.locator('[data-detail-mode=edit]').count()) await measure(route, 'edit', i)
      await win.keyboard.press('Escape')
      await win.waitForTimeout(400)
    }
    await win.keyboard.press('Escape')
  }
}
await app.close()

writeFileSync(join(out, `label-gap-${theme}.json`), JSON.stringify(results, null, 1))
const groups = new Map()
for (const r of results) {
  if (r.gap === undefined) continue
  const k = `${r.mode} ${r.group}`
  if (!groups.has(k)) groups.set(k, [])
  groups.get(k).push(r)
}
const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1)
console.log(
  `theme ${theme}, dpr ${dpr}: label baseline → first ink of the content; K = ${K}px, Section title S = ${S}px`
)
console.log('mode group'.padEnd(48), 'n'.padStart(3), '  min   med   max  box  sample')
for (const [k, list] of [...groups].sort()) {
  const g = list.map((r) => r.gap).sort((a, b) => a - b)
  const med = g[Math.floor(g.length / 2)]
  // A title over a group of fields is a heading of its own; a record page's Section title has its own distance.
  const target = k.endsWith('→ field') ? null : k.includes(' Section →') ? S : K
  const off =
    target !== null && k.startsWith('view') && (g[0] < target - 1 || g.at(-1) > target + 1)
      ? ' ✗'
      : ''
  const t = target ?? K
  const far = list.reduce((a, b) => (Math.abs(b.gap - t) > Math.abs(a.gap - t) ? b : a))
  console.log(
    k.slice(0, 48).padEnd(48),
    String(g.length).padStart(3),
    fmt(g[0]).padStart(5),
    fmt(med).padStart(5),
    fmt(g.at(-1)).padStart(5),
    String(list[0].boxGap).padStart(4),
    ` ${far.route} «${far.label}» ${fmt(far.gap)}${off}`
  )
}
const errors = results.filter((r) => r.error)
if (errors.length)
  console.log(
    `not measured: ${errors.length}`,
    JSON.stringify(errors.slice(0, 8).map((e) => [e.route, e.label, e.group, e.error]))
  )
