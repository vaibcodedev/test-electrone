// UI audit: layout shift while a page loads. Every read is held in main for AUDIT_DELAY ms and every script chunk for
// AUDIT_CHUNK_DELAY ms, so each route shows both of its skeletons: the route's own (PageSkeleton while the page chunk
// loads — each route is the first of its domain in one of the launches) and the page's (while its data loads).
// Per route:
//  CLS — the browser's layout-shift score (elements that stayed on screen and moved: header, filters, sections);
//  A / B — SKEL of the route skeleton / of the page's data skeletons (the worst phase). SKEL is how far the stubs on
//         screen are from what replaced them: for each stub (row, card, tile, bar) the best vertical overlap with a
//         box of the loaded page in the same column, weighted by its share of the window (0 — same places and
//         heights). It catches «a list of blocks, then the real layout», which CLS does not see.
// Usage: npm run build; node scripts/audit-cls.mjs <outDir> [light|dark]
// Env: AUDIT_SETS=empty,demo (data sets of «Тестовий режим», `empty` — a fresh base), AUDIT_DELAY=1200,
// AUDIT_CHUNK_DELAY=500, AUDIT_ROUTES=/ideas,/notes, AUDIT_MAX=0.01 (exit 1 above it), AUDIT_OPEN=1 (also open the
// first record of each list beside it, `?open=`), AUDIT_SHOTS=1 (a screenshot of every skeleton phase and of the
// loaded page), AUDIT_VERBOSE=1 (what moved, which stubs missed). With Git Bash — MSYS_NO_PATHCONV=1.
import { _electron as electron } from 'playwright-core'
import { mkdirSync, mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const out = process.argv[2] ?? 'audit-cls'
const theme = process.argv[3] ?? 'light'
const DELAY = Number(process.env.AUDIT_DELAY ?? 1200)
const CHUNK_DELAY = Number(process.env.AUDIT_CHUNK_DELAY ?? 500)
const MAX = Number(process.env.AUDIT_MAX ?? 0.01)
const SETS = (process.env.AUDIT_SETS ?? 'empty,demo').split(',')
const SHOTS = !!process.env.AUDIT_SHOTS
const VERBOSE = !!process.env.AUDIT_VERBOSE
const WIDTH = 1440
const HEIGHT = 900
mkdirSync(out, { recursive: true })

const ROUTES = process.env.AUDIT_ROUTES?.split(',') ?? [
  '/',
  '/ideas',
  '/boards',
  '/boards/{board}',
  '/calendar',
  '/checklists',
  '/checklists/{checklist}',
  '/freelance',
  '/freelance/p/{platform}',
  '/freelance/templates',
  '/freelance/portfolio',
  '/freelance/flags',
  '/freelance/goals',
  '/freelance/calculator',
  '/finance',
  '/finance/income',
  '/finance/expenses',
  '/finance/withdrawals',
  '/finance/debts',
  '/finance/plans',
  '/clients',
  '/clients/{client}',
  '/projects/{project}',
  '/notes',
  '/claude',
  '/snippets',
  '/components',
  '/components/{component}',
  '/libraries',
  '/problems',
  '/designs',
  '/designs/boards/{moodboard}',
  '/bookmarks',
  '/english',
  '/jobs',
  '/jobs/applications',
  '/jobs/interviews',
  '/jobs/companies',
  '/jobs/resumes',
  '/jobs/questions',
  '/jobs/stats',
  '/jobs/boards',
  '/knowledge',
  '/review',
  '/tags',
  '/trash',
  '/dev',
  '/settings',
  '/guide'
]

const LOOKUPS = {
  board: ['boards.list'],
  project: ['projects.list'],
  client: ['clients.list'],
  component: ['components.list'],
  checklist: ['checklists.list', { kind: 'run' }],
  moodboard: ['moodboards.list'],
  platform: ['platforms.list', undefined, (xs) => xs.find((x) => x.kind === 'upwork') ?? xs[0]]
}

/** The lazy chunk a route's page lives in: one per domain (`/projects/:id` is the CRM's). */
const domainOf = (route) => ({ projects: 'clients' })[route.split('/')[1]] ?? route.split('/')[1]

/** Launches: in the k-th, the k-th route of every domain — each route meets its page chunk not loaded yet. */
function rounds(routes) {
  const byDomain = new Map()
  for (const r of routes) byDomain.set(domainOf(r), [...(byDomain.get(domainOf(r)) ?? []), r])
  const out = []
  for (const list of byDomain.values()) list.forEach((r, i) => (out[i] ??= []).push(r))
  return out
}

/** Installed in the page once: layout shifts with their sources, and the stub phases while a route loads. */
function installProbes() {
  window.__shifts = []
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue
      window.__shifts.push({
        t: e.startTime,
        value: e.value,
        sources: (e.sources ?? []).map((s) => {
          const el = s.node?.nodeType === 1 ? s.node : s.node?.parentElement
          return {
            node: el ? `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 90)}` : '?',
            from: [Math.round(s.previousRect.y), Math.round(s.previousRect.height)],
            to: [Math.round(s.currentRect.y), Math.round(s.currentRect.height)]
          }
        })
      })
    }
  }).observe({ type: 'layout-shift', buffered: true })

  /** The stubs on screen: outermost skeleton-only boxes with a fill (row, card, tile) or a Skeleton itself. */
  window.__units = () => {
    const root = document.querySelector('main') ?? document.body
    const only = new Map()
    const skeletonOnly = (el) => {
      if (only.has(el)) return only.get(el)
      let ok = el.matches('[data-slot=skeleton]')
      if (!ok) {
        ok = el.children.length > 0
        for (const n of el.childNodes)
          if (n.nodeType === 3 && n.textContent.trim()) ok = false
          else if (
            n.nodeType === 1 &&
            (n.matches('svg,img,input,textarea,button,canvas,video') || !skeletonOnly(n))
          )
            ok = false
      }
      only.set(el, ok)
      return ok
    }
    const filled = (el) => {
      const s = getComputedStyle(el)
      return (
        el.matches('[data-slot=skeleton]') ||
        s.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
        s.borderTopWidth !== '0px'
      )
    }
    const units = []
    const walk = (el) => {
      for (const c of el.children) {
        if (skeletonOnly(c) && filled(c)) {
          const r = c.getBoundingClientRect()
          if (r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0)
            units.push({
              x: r.left,
              y: r.top,
              w: r.width,
              h: r.height,
              cls: String(c.className).slice(0, 70)
            })
        } else walk(c)
      }
    }
    walk(root)
    return units
  }

  /** Samples the stubs every 50 ms; a phase is a run of samples with the same stubs in the same places. */
  window.__watch = () => {
    window.__phases = []
    let last = ''
    clearInterval(window.__watchTimer)
    window.__watchTimer = setInterval(() => {
      const units = window.__units()
      const route = !!document.querySelector('main [aria-label="Завантаження сторінки"]')
      const sig = `${route}|${units.map((u) => `${Math.round(u.x)},${Math.round(u.y)},${Math.round(u.w)},${Math.round(u.h)}`).join(';')}`
      if (sig === last) window.__phases[window.__phases.length - 1].n++
      else if (units.length) window.__phases.push({ route, units, n: 1 })
      last = units.length ? sig : ''
    }, 50)
  }
  window.__stop = () => clearInterval(window.__watchTimer)

  /** Every visible box of the loaded page (candidates for what replaced a stub). */
  window.__boxes = () => {
    const root = document.querySelector('main') ?? document.body
    const boxes = []
    for (const el of root.querySelectorAll('*')) {
      const r = el.getBoundingClientRect()
      if (r.height < 6 || r.width < 6 || r.bottom < 0 || r.top > innerHeight) continue
      boxes.push({ x: r.left, y: r.top, w: r.width, h: r.height })
    }
    const m = root.getBoundingClientRect()
    return {
      boxes,
      vw: innerWidth,
      vh: innerHeight,
      clip: [m.top, Math.min(m.bottom, innerHeight) - 32],
      skeletons: root.querySelectorAll('[data-slot=skeleton]').length
    }
  }
}

function skelScore(units, { boxes, vw, vh, clip }) {
  let score = 0
  const misses = []
  let extra = 0
  for (const whole of units) {
    // What of the stub is on screen: the page panel clips the rest (less its bottom padding, 24–32px by page).
    const top = Math.max(whole.y, clip[0])
    const bottom = Math.min(whole.y + whole.h, clip[1])
    if (bottom - top < 4) continue
    const u = { ...whole, y: top, h: bottom - top }
    let best = 0
    let content = null
    for (const box of boxes) {
      // Clipped like the stub: a card running past the panel is compared by what of it is on screen.
      const by = Math.max(box.y, clip[0])
      const b = { ...box, y: by, h: Math.min(box.y + box.h, clip[1]) - by }
      if (b.h <= 0) continue
      const ox = Math.min(u.x + u.w, b.x + b.w) - Math.max(u.x, b.x)
      const oy = Math.min(u.y + u.h, b.y + b.h) - Math.max(u.y, b.y)
      if (ox <= 0 || oy <= 0) continue
      const holds =
        b.x <= u.x + 2 && b.y <= u.y + 2 && b.x + b.w >= u.x + u.w - 2 && b.y + b.h >= u.y + u.h - 2
      if (!holds || b.h < u.h * 1.5) content ||= b
      if (ox / Math.min(u.w, b.w) < 0.5) continue
      best = Math.max(best, oy / (Math.max(u.y + u.h, b.y + b.h) - Math.min(u.y, b.y)))
    }
    // Nothing but the boxes around it is there now: more stubs than records (a short list), not a jump.
    if (!content) {
      extra++
      continue
    }
    const visH = Math.max(0, Math.min(u.y + u.h, vh) - Math.max(u.y, 0))
    const visW = Math.max(0, Math.min(u.x + u.w, vw) - Math.max(u.x, 0))
    const part = ((1 - best) * visH * visW) / (vw * vh)
    score += part
    if (part > 0.0005) misses.push({ ...u, best: best.toFixed(2), part, by: content })
  }
  return { score, extra, misses: misses.sort((a, b) => b.part - a.part) }
}

async function launch(set) {
  const userData = mkdtempSync(join(tmpdir(), 'vault-cls-'))
  const app = await electron.launch({
    args: [resolve('.'), `--user-data-dir=${userData}`, '--vault-sandbox'],
    env: { ...process.env, NODE_ENV: 'production', VAULT_NO_NOTIFY: '1', VAULT_FAKE_LINK_META: '1' }
  })
  const win = await app.firstWindow()
  const errors = []
  win.on('pageerror', (e) => errors.push(String(e)))
  await app.evaluate(
    ({ BrowserWindow }, [w, h]) => {
      const win = BrowserWindow.getAllWindows()[0]
      win.setSize(w, h)
      win.setContentSize(w, h)
      win.show()
    },
    [WIDTH, HEIGHT]
  )
  await win.waitForLoadState('domcontentloaded')
  const rpc = (p, a) => win.evaluate(([p, a]) => window.vault.rpc(p, a), [p, a])
  await rpc('settings.update', { theme, quickAddShortcut: 'CommandOrControl+Alt+Shift+F9' })
  if (set !== 'empty') {
    const r = await rpc('sandbox.fill', set)
    if (!r.ok) throw new Error(`fill ${set}: ${r.error}`)
  }
  // Every rpc waits `__clsDelay` ms in main and every script chunk `__chunkDelay`; what is in flight is counted.
  await app.evaluate(({ ipcMain, session }) => {
    const map = ipcMain._invokeHandlers
    const orig = map.get('vault:rpc')
    globalThis.__clsDelay = 0
    globalThis.__chunkDelay = 0
    globalThis.__clsInflight = 0
    map.set('vault:rpc', async (...args) => {
      globalThis.__clsInflight++
      try {
        if (globalThis.__clsDelay) await new Promise((r) => setTimeout(r, globalThis.__clsDelay))
        return await orig(...args)
      } finally {
        globalThis.__clsInflight--
      }
    })
    session.defaultSession.webRequest.onBeforeRequest((d, cb) => {
      if (!globalThis.__chunkDelay || !/\/assets\/.+\.js$/.test(d.url)) return cb({})
      globalThis.__clsInflight++
      setTimeout(() => {
        globalThis.__clsInflight--
        cb({})
      }, globalThis.__chunkDelay)
    })
  })
  await win.evaluate(installProbes)
  await win.waitForTimeout(1500)
  return { app, win, rpc, errors, userData }
}

async function measureRoutes(set, routes) {
  const { app, win, rpc, errors, userData } = await launch(set)
  const setDelays = (on) =>
    app.evaluate(
      (_, [d, c]) => {
        globalThis.__clsDelay = d
        globalThis.__chunkDelay = c
      },
      on ? [DELAY, CHUNK_DELAY] : [0, 0]
    )
  const settle = async () => {
    let quiet = 0
    for (let i = 0; i < 100 && quiet < 4; i++) {
      await win.waitForTimeout(200)
      quiet = (await app.evaluate(() => globalThis.__clsInflight)) === 0 ? quiet + 1 : 0
    }
    await win.waitForTimeout(600)
  }
  const measure = async (route, name) => {
    await settle()
    await setDelays(true)
    const t0 = await win.evaluate(() => performance.now())
    await win.evaluate((h) => {
      window.__watch()
      location.hash = `#${h}`
    }, route)
    // Screenshots of the phases: one while the route skeleton should be up, one in the data skeleton.
    if (SHOTS) {
      await win.waitForTimeout(CHUNK_DELAY + 200)
      await win.screenshot({ path: join(out, `${set}_${name}_1.png`) })
      await win.waitForTimeout(Math.max(0, DELAY - 400))
      await win.screenshot({ path: join(out, `${set}_${name}_2.png`) })
    }
    await settle()
    await setDelays(false)
    await win.evaluate(() => window.__stop())
    if (SHOTS) await win.screenshot({ path: join(out, `${set}_${name}_3.png`) })
    const { phases, fin, shifts } = await win.evaluate((t0) => {
      return {
        phases: window.__phases.filter((p) => p.n >= 2),
        fin: window.__boxes(),
        shifts: window.__shifts.filter((s) => s.t >= t0)
      }
    }, t0)
    const scored = phases.map((p) => ({ route: p.route, ...skelScore(p.units, fin) }))
    const worst = (route) =>
      scored.filter((p) => p.route === route).sort((a, b) => b.score - a.score)[0]
    return {
      cls: shifts.reduce((a, s) => a + s.value, 0),
      a: worst(true),
      b: worst(false),
      shifts,
      stuck: fin.skeletons
    }
  }

  const rows = []
  for (const raw of routes) {
    let route = raw
    for (const [token, [path, arg, pick = (xs) => xs[0]]] of Object.entries(LOOKUPS)) {
      if (!route?.includes(`{${token}}`)) continue
      const r = await rpc(path, arg)
      const list = r.ok ? (Array.isArray(r.data) ? r.data : (r.data?.items ?? [])) : []
      const hit = pick(list)
      route = hit ? route.replace(`{${token}}`, hit.id) : null
    }
    if (!route) continue
    const name = raw.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'
    rows.push({ route: raw, ...(await measure(route, name)) })
    process.stderr.write(`${set} ${raw}\n`)
    if (process.env.AUDIT_OPEN && !raw.includes('{')) {
      const key = await win.evaluate(() =>
        document.querySelector('main [data-row-key]')?.getAttribute('data-row-key')
      )
      if (key)
        rows.push({
          route: `${raw}?open`,
          ...(await measure(`${route}?open=${key}`, `${name}_open`))
        })
    }
  }
  await app.close()
  rmSync(`${userData}-sandbox`, { recursive: true, force: true, maxRetries: 3 })
  return { rows, errors }
}

let failed = 0
const fmt = (n) => (n === undefined ? '—' : n.toFixed(4)).padStart(7)
for (const set of SETS) {
  const rows = []
  const errors = []
  for (const group of rounds(ROUTES)) {
    const r = await measureRoutes(set, group)
    rows.push(...r.rows)
    errors.push(...r.errors)
  }
  rows.sort((a, b) => ROUTES.indexOf(a.route.split('?')[0]) - ROUTES.indexOf(b.route.split('?')[0]))
  console.log(`\n=== ${set} (rpc ${DELAY} ms, chunks ${CHUNK_DELAY} ms, ${theme}) ===`)
  console.log(
    '  route'.padEnd(36),
    'CLS'.padStart(7),
    'A'.padStart(7),
    'B'.padStart(7),
    '  extra stubs A/B'
  )
  for (const r of rows) {
    const bad = r.cls > MAX || (r.a?.score ?? 0) > MAX || (r.b?.score ?? 0) > MAX || r.stuck > 0
    if (bad) failed++
    console.log(
      `${bad ? '✗' : '✓'} ${r.route.padEnd(33)} ${fmt(r.cls)} ${fmt(r.a?.score)} ${fmt(r.b?.score)}  ${r.a?.extra ?? '—'}/${r.b?.extra ?? '—'}${r.stuck ? `  skeletons left: ${r.stuck}` : ''}`
    )
    if (!VERBOSE || !bad) continue
    for (const s of r.shifts.slice(0, 4))
      for (const src of s.sources.slice(0, 2))
        console.log(`     shift ${s.value.toFixed(4)} ${src.node}  y,h ${src.from} → ${src.to}`)
    for (const [tag, p] of [
      ['A', r.a],
      ['B', r.b]
    ])
      for (const m of p?.misses.slice(0, 3) ?? [])
        console.log(
          `     ${tag} stub ${Math.round(m.x)},${Math.round(m.y)} ${Math.round(m.w)}×${Math.round(m.h)} best ${m.best} ${m.cls} by ${[m.by.x, m.by.y, m.by.w, m.by.h].map(Math.round)}`
        )
  }
  if (errors.length) console.log('page errors:', errors.slice(0, 3).join(' | '))
}
console.log(failed ? `\n${failed} route(s) above ${MAX}` : `\nall routes ≤ ${MAX}`)
process.exit(failed ? 1 : 0)
