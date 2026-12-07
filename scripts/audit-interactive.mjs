// UI audit of what screenshots don't show (docs/ui-audit.md §4, §9): walks every route with Tab and reports focus
// stops without a visible indicator, off screen, covered or nameless; pointer targets under 24px; and, at 125–200 %
// zoom, content that leaves the window. Usage: npm run build; node scripts/audit-interactive.mjs <outDir> [dark|light]
import { _electron as electron } from 'playwright-core'
import { mkdirSync, mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const [outDir = 'shots-interactive', theme = 'light'] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })
const app = await electron.launch({
  args: [resolve('.'), `--user-data-dir=${mkdtempSync(join(tmpdir(), 'vault-int-'))}`],
  env: { ...process.env, NODE_ENV: 'production', VAULT_NO_NOTIFY: '1', VAULT_FAKE_LINK_META: '1' }
})
const win = await app.firstWindow()
const errors = []
win.on('pageerror', (e) => errors.push(String(e.message)))
win.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const size = (w, h) =>
  app.evaluate(
    ({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h),
    [w, h]
  )
const zoom = (z) =>
  app.evaluate(
    ({ BrowserWindow }, z) => BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(z),
    z
  )
await size(1440, 900)
await win.waitForLoadState('domcontentloaded')
const rpc = (p, a) => win.evaluate(([p, a]) => window.vault.rpc(p, a), [p, a])
await rpc('settings.update', { theme })
const { seed } = await import('./seed.mjs')
await seed(rpc)

const first = async (path) => (await rpc(path)).data?.[0]?.id ?? 'missing'
const ROUTES = [
  '/',
  '/ideas',
  '/boards',
  `/boards/${await first('boards.list')}`,
  '/calendar',
  '/review',
  '/checklists',
  '/freelance',
  '/freelance/templates',
  '/freelance/calculator',
  '/clients',
  `/projects/${await first('projects.list')}`,
  '/finance',
  '/finance/income',
  '/finance/expenses',
  '/finance/debts',
  '/jobs',
  '/jobs/applications',
  '/jobs/boards',
  '/jobs/resumes',
  `/notes?open=${await first('notes.list')}`,
  '/snippets',
  `/components/${await first('components.list')}`,
  '/libraries',
  '/bookmarks',
  '/designs',
  '/english',
  '/dev',
  '/tags',
  '/settings',
  '/guide'
]

const open = async (route) => {
  await win.evaluate((r) => (window.location.hash = '#' + r), route)
  await win.waitForTimeout(900)
}

/** The focused element: is the focus visible, the element on screen and named? */
const inspect = () =>
  win.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body) return null
    const look = (n, pseudo) => {
      const s = getComputedStyle(n, pseudo)
      return [
        s.outlineStyle === 'none' ? '' : s.outlineWidth + s.outlineColor,
        s.boxShadow,
        s.borderColor,
        s.backgroundColor,
        s.textDecorationLine,
        s.opacity
      ].join('|')
    }
    // The ring may be drawn by the element, its ::after (stretched card link) or a wrapper (focus-within).
    const chain = [el, el.parentElement, el.parentElement?.parentElement].filter(Boolean)
    const snap = () => [...chain.map((n) => look(n)), look(el, '::after')].join('§')
    const focused = snap()
    el.blur()
    const rest = snap()
    el.focus({ preventScroll: true })
    const r = el.getBoundingClientRect()
    const name = (
      el.getAttribute('aria-label') ||
      (el.getAttribute('aria-labelledby') &&
        document.getElementById(el.getAttribute('aria-labelledby').split(' ')[0])?.textContent) ||
      el.labels?.[0]?.textContent ||
      el.textContent ||
      el.getAttribute('placeholder') ||
      el.getAttribute('title') ||
      ''
    ).trim()
    const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    const editor = el.closest('.cm-editor')
    return {
      id: `${el.tagName.toLowerCase()}${el.getAttribute('role') ? `[${el.getAttribute('role')}]` : ''} «${name.slice(0, 40)}»`,
      invisible: !editor && focused === rest,
      offscreen:
        r.width === 0 ||
        r.bottom <= 0 ||
        r.right <= 0 ||
        r.top >= innerHeight ||
        r.left >= innerWidth,
      covered: !!at && !el.contains(at) && !at.contains(el) && !at.closest('label')?.control,
      nameless: !name && !editor
    }
  })

/** Controls whose pointer target is under 24×24 (an invisible ::after may widen it: probe the points around). */
const smallTargets = () =>
  win.evaluate(() =>
    [...document.querySelectorAll('button, a[href], [role=checkbox], [role=switch], [role=radio]')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height || r.top < 0 || r.bottom > innerHeight) return false
        if (r.width >= 24 && r.height >= 24) return false
        // A link inside a sentence is exempt (WCAG 2.5.8 «inline»).
        if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') return false
        const x = r.x + r.width / 2
        const y = r.y + r.height / 2
        const hit = (dx, dy) => {
          const at = document.elementFromPoint(x + dx, y + dy)
          return !!at && (el.contains(at) || at.closest('label')?.control === el)
        }
        return !(hit(-11, 0) && hit(11, 0) && hit(0, -11) && hit(0, 11))
      })
      .map((el) => {
        const r = el.getBoundingClientRect()
        const name = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)
        return `«${name}» ${Math.round(r.width)}×${Math.round(r.height)}`
      })
  )

const report = { focus: {}, targets: {}, zoom: {} }
await win.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })
for (const route of ROUTES) {
  await open(route)
  const found = new Set()
  const seen = new Map()
  for (let i = 0; i < 70; i++) {
    await win.keyboard.press('Tab')
    const s = await inspect()
    if (!s) continue
    seen.set(s.id, (seen.get(s.id) ?? 0) + 1)
    if (seen.get(s.id) > 3) break
    for (const k of ['invisible', 'offscreen', 'covered', 'nameless'])
      if (s[k]) found.add(`${k}: ${s.id}`)
  }
  if (found.size) report.focus[route] = [...found]
  await open(route)
  const small = [...new Set(await smallTargets())]
  if (small.length) report.targets[route] = small
}

for (const z of [1.25, 1.5, 2]) {
  await zoom(z)
  for (const route of ROUTES) {
    await open(route)
    const out = await win.evaluate(() => {
      const scrollerOf = (el) => {
        for (let p = el.parentElement; p; p = p.parentElement)
          if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return p
        return null
      }
      return [...document.querySelectorAll('button, input, h1, h2, h3, [data-slot=card]')]
        .filter((el) => {
          const r = el.getBoundingClientRect()
          if (!r.width || r.right <= innerWidth + 1) return false
          const s = scrollerOf(el)
          return !s || !/(auto|scroll)/.test(getComputedStyle(s).overflowX)
        })
        .slice(0, 4)
        .map((el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).slice(0, 40))
    })
    if (out.length) {
      report.zoom[`${z * 100}% ${route}`] = out
      const name = `${z * 100}_${route.replace(/[^a-z]+/gi, '_').slice(0, 40)}.png`
      await win.screenshot({ path: join(outDir, name) })
    }
  }
}
await zoom(1)
writeFileSync(
  join(outDir, 'report.json'),
  JSON.stringify({ ...report, errors: [...new Set(errors)] }, null, 1)
)
for (const [group, byRoute] of Object.entries(report)) {
  console.log(`## ${group}: ${Object.keys(byRoute).length} screens`)
  for (const [route, items] of Object.entries(byRoute))
    console.log(route.replace(/[0-9a-f-]{36}/, '…'), '|', items.slice(0, 6).join('; '))
}
console.log('## errors', [...new Set(errors)].slice(0, 5))
await app.close()
