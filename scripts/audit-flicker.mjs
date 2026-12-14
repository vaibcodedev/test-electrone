// UI audit: does a skeleton blink? Every read is held in main for D ms (AUDIT_DELAYS, one launch per D, so every
// route meets its queries uncached) and the page is sampled on every animation frame: a frame «shows a skeleton» when
// a `[data-slot=skeleton]` in the page panel is painted (on screen, opacity along its ancestors above 5%).
// Per route and delay:
//  frames — frames with a skeleton painted; first — ms from the click to the first frame with a skeleton (painted, or a
//  SkeletonReveal box already come in); held — how long it stayed on screen; ready — ms until the page is as it stays
//  (no skeleton element left, its text as at the end).
// Expectations (docs/design-system.md §11 «Завантаження та скелетони»): a fast answer (≤ AUDIT_FAST, 120 ms) shows no
// skeleton frame; a slow one shows it no shorter than the minimum. Exit 1 if a fast answer showed a skeleton, or a
// shown skeleton left before SKELETON_MIN_SHOW (less a frame).
// Usage: npm run build; node scripts/audit-flicker.mjs <outDir> [light|dark]
// Env: AUDIT_DELAYS=40,120,400,1500, AUDIT_ROUTES=/ideas,/clients, AUDIT_SET=demo, AUDIT_SHOTS=1 (screenshots while
// the slowest delays load), AUDIT_FAST=120, AUDIT_MIN_SHOW=350. With Git Bash — MSYS_NO_PATHCONV=1.
import { _electron as electron } from 'playwright-core'
import { mkdirSync, mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const out = process.argv[2] ?? 'audit-flicker'
const theme = process.argv[3] ?? 'light'
const DELAYS = (process.env.AUDIT_DELAYS ?? '40,120,400,1500').split(',').map(Number)
const SET = process.env.AUDIT_SET ?? 'demo'
const SHOTS = !!process.env.AUDIT_SHOTS
const FAST = Number(process.env.AUDIT_FAST ?? 120)
const MIN_SHOW = Number(process.env.AUDIT_MIN_SHOW ?? 350)
const ROUTES = process.env.AUDIT_ROUTES?.split(',') ?? [
  '/finance/expenses',
  '/clients',
  '/boards',
  '/ideas',
  '/settings',
  '/notes',
  '/jobs/interviews',
  '/dev'
]
mkdirSync(out, { recursive: true })

/** Installed in the page: one sample per animation frame while `__flick.start()` runs. */
function installProbe() {
  const painted = (el) => {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) return 0
    let o = 1
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const s = getComputedStyle(n)
      if (s.visibility === 'hidden' || s.display === 'none') return 0
      o *= Number(s.opacity)
      if (o < 0.05) return 0
    }
    return o
  }
  window.__flick = {
    frames: [],
    running: false,
    start() {
      this.frames = []
      this.running = true
      this.t0 = performance.now()
      const tick = () => {
        if (!this.running) return
        const all = document.querySelectorAll('main [data-slot=skeleton]')
        let seen = 0
        for (let i = 0; i < all.length && i < 40; i++) seen = Math.max(seen, painted(all[i]))
        // A revealed skeleton box (SkeletonReveal) counts from its first frame, while its fade is still faint.
        const rv = !!document.querySelector(
          'main [data-skeleton=fading], main [data-skeleton=shown]'
        )
        const text = document.querySelector('main')?.innerText.length ?? 0
        this.frames.push({ t: performance.now() - this.t0, n: all.length, seen, rv, text })
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    },
    stop() {
      this.running = false
      return this.frames
    }
  }
}

async function launch() {
  const userData = mkdtempSync(join(tmpdir(), 'vault-flicker-'))
  const app = await electron.launch({
    args: [resolve('.'), `--user-data-dir=${userData}`, '--vault-sandbox'],
    env: { ...process.env, NODE_ENV: 'production', VAULT_NO_NOTIFY: '1', VAULT_FAKE_LINK_META: '1' }
  })
  const win = await app.firstWindow()
  const errors = []
  win.on('pageerror', (e) => errors.push(String(e)))
  await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    w.setContentSize(1440, 900)
    w.show()
  })
  await win.waitForLoadState('domcontentloaded')
  const rpc = (p, a) => win.evaluate(([p, a]) => window.vault.rpc(p, a), [p, a])
  await rpc('settings.update', { theme, quickAddShortcut: 'CommandOrControl+Alt+Shift+F9' })
  if (SET !== 'empty') {
    const r = await rpc('sandbox.fill', SET)
    if (!r.ok) throw new Error(`fill ${SET}: ${r.error}`)
  }
  await app.evaluate(({ ipcMain }) => {
    const map = ipcMain._invokeHandlers
    const orig = map.get('vault:rpc')
    globalThis.__delay = 0
    globalThis.__inflight = 0
    map.set('vault:rpc', async (...args) => {
      globalThis.__inflight++
      try {
        if (globalThis.__delay) await new Promise((r) => setTimeout(r, globalThis.__delay))
        return await orig(...args)
      } finally {
        globalThis.__inflight--
      }
    })
  })
  await win.evaluate(installProbe)
  // The idle warm-up of chunks (WARM_PATHS) runs 2 s after the start: let it pass, as in a real session.
  await win.waitForTimeout(3000)
  return { app, win, errors, userData }
}

async function run(delay) {
  const { app, win, errors, userData } = await launch()
  const settle = async () => {
    let quiet = 0
    for (let i = 0; i < 100 && quiet < 3; i++) {
      await win.waitForTimeout(100)
      const busy = await app.evaluate(() => globalThis.__inflight)
      const skel = await win.evaluate(
        () => document.querySelectorAll('main [data-slot=skeleton]').length
      )
      quiet = busy === 0 && skel === 0 ? quiet + 1 : 0
    }
  }
  // A first visit right after the start meets main still busy (indexing the filled base): warm up off the list.
  await win.evaluate(() => (location.hash = '#/trash'))
  await settle()
  await win.waitForTimeout(1500)
  const rows = []
  for (const route of ROUTES) {
    await settle()
    await app.evaluate((_, d) => (globalThis.__delay = d), delay)
    await win.evaluate((h) => {
      window.__flick.start()
      location.hash = `#${h}`
    }, route)
    const name = `${route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')}_${delay}`
    if (SHOTS && delay >= 400) {
      await win.waitForTimeout(Math.min(delay - 60, 260))
      await win.screenshot({ path: join(out, `${name}_${theme}_1.png`) })
    }
    await settle()
    await win.waitForTimeout(200)
    const frames = await win.evaluate(() => window.__flick.stop())
    await app.evaluate(() => (globalThis.__delay = 0))
    if (SHOTS && delay >= 400) await win.screenshot({ path: join(out, `${name}_${theme}_2.png`) })
    const seen = frames.filter((f) => f.seen > 0)
    const vis = frames.filter((f) => f.seen > 0 || f.rv)
    const step = frames.length > 1 ? frames.at(-1).t / (frames.length - 1) : 16
    // Ready: the page as it stays — no skeleton left and its text as at the end.
    const end = frames.at(-1)?.text
    const ready = frames.find((f, i) => frames.slice(i).every((g) => g.n === 0 && g.text === end))
    rows.push({
      route,
      delay,
      frames: seen.length,
      total: frames.length,
      first: vis[0]?.t,
      held: vis.length ? vis.at(-1).t - vis[0].t + step : 0,
      ready: ready?.t
    })
    process.stderr.write(`${delay} ${route}\n`)
  }
  await app.close()
  rmSync(`${userData}-sandbox`, { recursive: true, force: true, maxRetries: 3 })
  return { rows, errors }
}

const ms = (n) => (n === undefined ? '—' : String(Math.round(n))).padStart(6)
let failed = 0
const all = []
for (const d of DELAYS) {
  const { rows, errors } = await run(d)
  all.push(...rows)
  if (errors.length) console.log('page errors:', errors.slice(0, 3).join(' | '))
}
console.log(`\n=== skeleton frames (${SET}, ${theme}) ===`)
console.log(
  '  route'.padEnd(24),
  'rpc'.padStart(6),
  'frames'.padStart(7),
  'first'.padStart(6),
  'held'.padStart(6),
  'ready'.padStart(6)
)
for (const r of all) {
  // Frames are sampled before they are painted: allow one frame of slack on the minimum.
  const bad = (r.delay <= FAST && r.frames > 0) || (r.frames > 0 && r.held < MIN_SHOW - 17)
  if (bad) failed++
  console.log(
    `${bad ? '✗' : '✓'} ${r.route.padEnd(22)} ${ms(r.delay)} ${String(r.frames).padStart(7)} ${ms(r.first)} ${ms(r.held)} ${ms(r.ready)}`
  )
}
console.log(failed ? `\n${failed} row(s) blink` : '\nno blinking skeletons')
process.exit(failed ? 1 : 0)
