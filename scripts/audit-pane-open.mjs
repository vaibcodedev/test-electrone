// UI audit: does a record jump while it opens? A real mouse click on a record of the list (not a change of the hash),
// then every painted frame for AUDIT_MS ms: the boxes of the record's key parts — title, chips (PropertyRow), the
// first editor (CodeMirror), «+ Поле» (OptionalFields), the aside (EntityAside), header (SaveStatus, ✕, «На всю
// сторінку») — measured against the record's own card (the pane's slide-in moves them all, that is not a jump), the
// card against its panel (the slide-in itself), the list beside it, the skeletons painted, the body's scroll, focus.
// Two clicks per route: `open` (nothing open yet) and `switch` (another record open beside the list), each with every
// read held in main for each of AUDIT_DELAYS ms (one launch per delay, as audit-flicker).
// Per node: when it came (ms after the click), how many frames it moved after its first one and by how much at most
// (Δy/Δh/Δx/Δw, px), when it last moved. «settled» — the last frame anything in the record moved; «last» — what moved
// then. Exit 1 if a node of the record moved more than AUDIT_TOL px after the record's first frame.
// Usage: npm run build; node scripts/audit-pane-open.mjs <outDir> [light|dark]
// Env: AUDIT_ROUTES=/problems,/notes, AUDIT_DELAYS=40,400, AUDIT_MS=1500, AUDIT_TOL=1, AUDIT_SET=many, AUDIT_SIZE=1440x900,
// AUDIT_VERBOSE=1 (every move: frame time, node, from → to), AUDIT_SHOTS=1 (a screenshot at 30 ms and at the end),
// AUDIT_RENDERS=1 (React components rendered / mounted during the opening, by where they draw: list rows, the record,
// the rest of the page — through the DevTools hook; walking the tree costs time, so the timings of that run are not
// the real ones). With Git Bash — MSYS_NO_PATHCONV=1.
import { _electron as electron } from 'playwright-core'
import { mkdirSync, mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const out = process.argv[2] ?? 'audit-pane-open'
const theme = process.argv[3] ?? 'light'
const DELAYS = (process.env.AUDIT_DELAYS ?? '40,400').split(',').map(Number)
const SET = process.env.AUDIT_SET ?? 'many'
const MS = Number(process.env.AUDIT_MS ?? 1500)
const TOL = Number(process.env.AUDIT_TOL ?? 1)
const VERBOSE = !!process.env.AUDIT_VERBOSE
const SHOTS = !!process.env.AUDIT_SHOTS
const RENDERS = !!process.env.AUDIT_RENDERS
const SIZE = (process.env.AUDIT_SIZE ?? '1440x900').split('x').map(Number)
const ROUTES = process.env.AUDIT_ROUTES?.split(',') ?? [
  '/problems',
  '/notes',
  '/snippets',
  '/ideas',
  '/libraries',
  '/claude',
  '/jobs/questions',
  '/freelance/templates',
  '/freelance/flags',
  '/freelance/portfolio',
  '/bookmarks',
  '/english',
  '/jobs/companies',
  '/checklists',
  '/components',
  '/designs',
  '/finance/debts',
  '/clients'
]
mkdirSync(out, { recursive: true })

/** Installed in the page: `__pane.start()` samples every frame until `stop()`; t is ms after the pointer went down. */
function installProbe() {
  const ids = new WeakMap()
  let next = 1
  const idOf = (el) => (el ? (ids.get(el) ?? (ids.set(el, next++), next - 1)) : 0)
  const box = (el, rel) => {
    if (!el) return null
    const r = el.getBoundingClientRect()
    if (!r.width && !r.height) return null
    return [r.left - rel.left, r.top - rel.top, r.width, r.height]
  }
  const opacity = (el) => {
    let o = 1
    for (let n = el; n && n !== document.documentElement; n = n.parentElement)
      o *= Number(getComputedStyle(n).opacity)
    return o
  }
  const painted = (root) => {
    let n = 0
    for (const s of root?.querySelectorAll('[data-slot=skeleton]') ?? []) {
      const r = s.getBoundingClientRect()
      if (r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && opacity(s) > 0.05)
        n++
    }
    return n
  }
  const ORIGIN = { left: 0, top: 0 }
  const sample = (t, key) => {
    // The record: the pane (or a dialog / record page holding one); a record page without it — the page panel.
    const pane =
      document.querySelector('[role=dialog] [data-detail-mode]') ??
      document.querySelector('main [data-detail-mode]')
    const root = pane ?? document.querySelector('main')
    const holder = pane?.closest('[data-slot=resizable-panel],[role=dialog]') ?? null
    const body = root?.querySelector('[data-detail-body]') ?? root
    const rel = root?.getBoundingClientRect() ?? ORIGIN
    const plus = [...(body?.querySelectorAll('button') ?? [])].find((b) =>
      b.querySelector('svg.lucide-plus')
    )?.parentElement
    const nodes = {
      header: pane?.querySelector(':scope > div:first-child'),
      save: root?.querySelector('[data-save-status]'),
      close: root?.querySelector('[data-close-detail]'),
      expand: root?.querySelector('[aria-label="На всю сторінку"]'),
      title: root?.querySelector('[data-record-title]'),
      chips: root?.querySelector('[role=group][aria-label="Властивості"]'),
      editor: body?.querySelector('.cm-editor'),
      plus: plus && plus !== body ? plus : null,
      body,
      aside: root?.querySelector('aside')
    }
    const boxes = {}
    for (const [k, el] of Object.entries(nodes)) boxes[k] = box(el, rel)
    // The aside's sections one by one (tags, links, mentions, files, dates), named by their first words.
    for (const s of nodes.aside?.firstElementChild?.children ?? [])
      boxes[`aside:${(s.textContent ?? '').trim().slice(0, 12)}`] ??= box(s, rel)
    const list = document.querySelector('main [data-slot=resizable-panel]')
    const row = key && document.querySelector(`main [data-row-key="${key}"]`)
    const a = document.activeElement
    return {
      t,
      pane: idOf(pane),
      card: pane && holder ? box(pane, holder.getBoundingClientRect()) : null,
      op: pane ? Math.round(opacity(pane) * 100) / 100 : null,
      boxes,
      list: box(list, ORIGIN),
      row: row ? box(row, ORIGIN) : null,
      url: location.hash.includes(`open=${key}`),
      skel:
        painted(document.querySelector('main')) + painted(document.querySelector('[role=dialog]')),
      title: (nodes.title?.value ?? nodes.title?.textContent ?? '').slice(0, 40),
      saveText: nodes.save?.textContent ?? '',
      scroll: body ? Math.round(body.scrollTop) : 0,
      contentH: body ? Math.round(body.scrollHeight) : 0,
      focus:
        a && a !== document.body
          ? `${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `[${a.getAttribute('aria-label')}]` : ''}${a.closest('.cm-editor') ? '.cm' : ''}`
          : '',
      fonts: document.fonts.status
    }
  }
  window.__pane = {
    frames: [],
    running: false,
    start(key) {
      this.frames = []
      this.running = true
      this.down = null
      this.before = sample(0, key).pane
      addEventListener('pointerdown', () => (this.down ??= performance.now()), {
        capture: true,
        once: true
      })
      // Sampled after each frame is painted (a task posted from its rAF): in the rAF itself the layout is the one
      // before that frame's ResizeObserver callbacks, which may still change it before the paint.
      const after = new MessageChannel()
      after.port1.onmessage = () => {
        if (this.down !== null) this.frames.push(sample(performance.now() - this.down, key))
      }
      const tick = () => {
        if (!this.running) return
        after.port2.postMessage(0)
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    },
    stop() {
      this.running = false
      return { frames: this.frames, before: this.before }
    }
  }
}

/**
 * Before React loads: a minimal DevTools hook. On each commit while `__renders.on`, the components that rendered
 * (PerformedWork) or mounted, by where their first DOM node is. A subtree whose child list is the previous one bailed
 * out whole and is skipped (as React DevTools does).
 */
function installRenderHook() {
  const COMPONENT = new Set([0, 1, 11, 14, 15])
  const noop = () => undefined
  const counts = { on: false, commits: 0, mounted: 0 }
  const AREAS = [
    ['rows', '[data-row-key]'],
    ['pane', '[data-detail-mode]'],
    ['header', '[data-slot=page-header]'],
    ['nav', '[data-slot=sidebar]'],
    ['main', 'main']
  ]
  window.__renders = counts
  const where = (fiber) => {
    for (let f = fiber; f; f = f.child) {
      if (f.tag === 5 && f.stateNode instanceof Element) {
        return AREAS.find(([, sel]) => f.stateNode.closest(sel))?.[0] ?? 'shell'
      }
    }
    return 'none'
  }
  const walk = (root) => {
    const stack = [root.current]
    while (stack.length) {
      const f = stack.pop()
      if (COMPONENT.has(f.tag)) {
        if (!f.alternate) counts.mounted++
        if (!f.alternate || f.flags & 1) {
          const area = where(f)
          counts[area] = (counts[area] ?? 0) + 1
        }
      }
      if (f.sibling) stack.push(f.sibling)
      if (f.child && (!f.alternate || f.alternate.child !== f.child)) stack.push(f.child)
    }
  }
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject(r) {
      this.renderers.set(this.renderers.size + 1, r)
      return this.renderers.size
    },
    checkDCE: noop,
    onScheduleFiberRoot: noop,
    onCommitFiberUnmount: noop,
    onPostCommitFiberRoot: noop,
    onCommitFiberRoot(_id, root) {
      if (!counts.on) return
      counts.commits++
      walk(root)
    }
  }
}

async function launch() {
  const userData = mkdtempSync(join(tmpdir(), 'vault-pane-'))
  const app = await electron.launch({
    args: [resolve('.'), `--user-data-dir=${userData}`, '--vault-sandbox'],
    env: { ...process.env, NODE_ENV: 'production', VAULT_NO_NOTIFY: '1', VAULT_FAKE_LINK_META: '1' }
  })
  const win = await app.firstWindow()
  const errors = []
  win.on('pageerror', (e) => errors.push(String(e)))
  await app.evaluate(({ BrowserWindow }, size) => {
    const w = BrowserWindow.getAllWindows()[0]
    w.setContentSize(...size)
    w.show()
  }, SIZE)
  await win.waitForLoadState('domcontentloaded')
  if (RENDERS) {
    await win.addInitScript(installRenderHook)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
  }
  const rpc = (p, a) => win.evaluate(([p, a]) => window.vault.rpc(p, a), [p, a])
  await rpc('settings.update', { theme, quickAddShortcut: 'CommandOrControl+Alt+Shift+F9' })
  if (SET !== 'empty') {
    const r = await rpc('sandbox.fill', SET)
    // A set filled in part (a block it could not add) still has the lists this audit opens.
    if (!r.ok) process.stderr.write(`fill ${SET}: ${r.error}\n`)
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
  // The idle warm-up of chunks runs 2 s after the start: let it pass, as in a real session.
  await win.waitForTimeout(3000)
  return { app, win, errors, userData }
}

/** Parts whose own size change is a jump (a title re-wrapping, an editor growing); the rest count by position. */
const SIZED = new Set(['header', 'save', 'close', 'expand', 'title', 'chips', 'editor', 'plus'])
const innerH = SIZE[1]

/** Per node: first frame it is there, moves after it (> 0.5 px between frames), the largest Δ of each side. */
function analyse(frames, before) {
  const start = frames.findIndex((f) => f.pane && f.pane !== before)
  const fs = start < 0 ? [] : frames.slice(start)
  const nodes = {}
  const moves = []
  const track = (name, get) => {
    let prev = null
    const n = { came: null, moves: 0, d: [0, 0, 0, 0], last: null }
    for (const f of fs) {
      const b = get(f)
      if (!b) continue
      if (n.came === null) n.came = f.t
      if (prev) {
        const d = b.map((v, i) => Math.abs(v - prev[i]))
        // Under the visible part of the record (below its card's height) a move is not seen: not counted.
        const seen = Math.min(prev[1], b[1]) < (f.card?.[3] ?? innerH)
        if (seen && d.some((v) => v > 0.5)) {
          n.moves++
          n.last = f.t
          d.forEach((v, i) => (n.d[i] = Math.max(n.d[i], v)))
          moves.push({ t: f.t, name, from: prev.map(Math.round), to: b.map(Math.round) })
        }
      }
      prev = b
    }
    nodes[name] = n
  }
  for (const k of new Set(fs.flatMap((f) => Object.keys(f.boxes)))) track(k, (f) => f.boxes[k])
  const inner = Object.entries(nodes).filter(([, n]) => n.moves)
  const lastMove = inner.sort((a, b) => b[1].last - a[1].last)[0]
  track('card', (f) => f.card)
  track('list', (f) => f.list)
  // A jump: a part that moved (x, y), or one that changed size itself; a box only growing at its end (the body, the
  // aside, a section) shows as the moves of what is under it.
  const worst = Math.max(
    0,
    ...inner.map(([k, n]) => Math.max(n.d[0], n.d[1], SIZED.has(k) ? Math.max(n.d[2], n.d[3]) : 0))
  )
  // Before the record: when the URL took it, when the list changed width, how far the clicked row went.
  const f0 = frames[0]
  const listAt = frames.find((f) => f0?.list && f.list && Math.abs(f.list[2] - f0.list[2]) > 0.5)?.t
  let rowMove = 0
  for (const f of frames)
    if (f0?.row && f.row)
      rowMove = Math.max(rowMove, Math.abs(f.row[0] - f0.row[0]), Math.abs(f.row[1] - f0.row[1]))
  // The longest frame before the record came: the main thread busy (rendering it), nothing painted meanwhile.
  let gap = 0
  for (let i = 1; i < frames.length && frames[i - 1].t < (fs[0]?.t ?? Infinity); i++)
    gap = Math.max(gap, frames[i].t - frames[i - 1].t)
  return {
    gap,
    urlAt: frames.find((f) => f.url)?.t,
    listAt,
    rowMove,
    first: fs[0]?.t,
    nodes,
    moves,
    worst,
    settled: lastMove?.[1].last,
    last: lastMove?.[0],
    skelFrames: frames.filter((f) => f.skel > 0).length,
    skelFirst: frames.find((f) => f.skel > 0)?.t,
    scroll: Math.max(0, ...fs.map((f) => f.scroll)),
    contentH: [...new Set(fs.map((f) => f.contentH))].slice(0, 6),
    saveText: [...new Set(fs.map((f) => f.saveText))].filter(Boolean),
    focus: [...new Set(fs.map((f) => f.focus))].filter(Boolean).slice(0, 4),
    fonts: [...new Set(frames.map((f) => f.fonts))]
  }
}

async function run(delay) {
  const { app, win, errors, userData } = await launch()
  const settle = async () => {
    let quiet = 0
    for (let i = 0; i < 100 && quiet < 3; i++) {
      await win.waitForTimeout(100)
      quiet = (await app.evaluate(() => globalThis.__inflight)) === 0 ? quiet + 1 : 0
    }
    await win.waitForTimeout(300)
  }
  await win.evaluate(() => (location.hash = '#/trash'))
  await settle()
  const rows = []
  for (const route of ROUTES) {
    await win.evaluate((h) => (location.hash = `#${h}`), route)
    await settle()
    let opened = null
    for (const kind of ['open', 'switch']) {
      // The first record of the list not open now (the list may have reflowed beside the first one).
      const key = await win.evaluate(
        (skip) =>
          [...document.querySelectorAll('main [data-row-key]')]
            .filter((el) => el.getBoundingClientRect().top < innerHeight - 60)
            .map((el) => el.getAttribute('data-row-key'))
            .find((k) => k !== skip),
        opened
      )
      // A record over the list (a dialog) leaves nothing to click beside it.
      if (!key || (await win.locator('[role=dialog]').count())) continue
      opened = key
      await settle()
      await app.evaluate((_, d) => (globalThis.__delay = d), delay)
      await win.evaluate((k) => {
        window.__pane.start(k)
        const r = window.__renders
        if (r) for (const n of Object.keys(r)) r[n] = n === 'on' ? true : 0
      }, key)
      // The card's stretched link; a list row without one (ListItem) answers a click anywhere: near its start.
      const row = win.locator(`main [data-row-key="${key}"]`).first()
      const link = row.locator('[data-card-link]').first()
      await (
        (await link.count())
          ? link.click({ timeout: 5000 })
          : row.click({ timeout: 5000, position: { x: 40, y: 14 } })
      ).catch((e) => process.stderr.write(`${route} ${kind}: ${e.message.split('\n')[0]}\n`))
      const name = `${route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')}_${kind}_${delay}`
      if (SHOTS) await win.screenshot({ path: join(out, `${name}_1.png`) })
      await win.waitForTimeout(MS)
      const { frames, before, renders } = await win.evaluate(() => {
        const r = window.__renders && { ...window.__renders }
        if (window.__renders) window.__renders.on = false
        return { ...window.__pane.stop(), renders: r }
      })
      await app.evaluate(() => (globalThis.__delay = 0))
      if (SHOTS) await win.screenshot({ path: join(out, `${name}_2.png`) })
      rows.push({ route, kind, delay, renders, ...analyse(frames, before) })
      process.stderr.write(`${delay} ${route} ${kind}\n`)
      // A record page (checklist, component): back to the list for the second click.
      if (!(await win.evaluate(() => location.hash.split('?')[0])).endsWith(route)) {
        await win.evaluate((h) => (location.hash = `#${h}`), route)
        await settle()
      }
    }
  }
  await app.close()
  rmSync(`${userData}-sandbox`, { recursive: true, force: true, maxRetries: 3 })
  return { rows, errors }
}

const px = (n) => (n ? String(Math.round(n)) : '·').padStart(4)
const ms = (n) => (n === undefined || n === null ? '—' : String(Math.round(n))).padStart(5)
let failed = 0
for (const d of DELAYS) {
  const { rows, errors } = await run(d)
  console.log(`\n=== record opening, rpc ${d} ms (${SET}, ${theme}) ===`)
  for (const r of rows) {
    const bad = r.first === undefined || r.worst > TOL
    if (bad) failed++
    console.log(
      `${bad ? '✗' : '✓'} ${`${r.route} ${r.kind}`.padEnd(30)} first ${ms(r.first)}  worst ${px(r.worst)}  settled ${ms(r.settled)} ${r.last ?? ''}  url ${ms(r.urlAt)} list ${ms(r.listAt)} row±${Math.round(r.rowMove)} gap ${Math.round(r.gap)}  skel ${r.skelFrames}${r.skelFirst !== undefined ? `@${Math.round(r.skelFirst)}` : ''}  scroll ${r.scroll}  h ${r.contentH.join('→')}  save ${r.saveText.join(' → ')}  focus ${r.focus.join(' → ') || '—'}`
    )
    if (r.renders)
      console.log(
        `     renders: ${Object.entries(r.renders)
          .filter(([k]) => k !== 'on')
          .map(([k, v]) => `${k} ${v}`)
          .join(', ')}`
      )
    for (const [k, n] of Object.entries(r.nodes)) {
      if (!n.moves && (n.came === null || n.came === r.first)) continue
      console.log(
        `     ${k.padEnd(7)} came ${ms(n.came)}  moves ${String(n.moves).padStart(3)}  Δy ${px(n.d[1])} Δh ${px(n.d[3])} Δx ${px(n.d[0])} Δw ${px(n.d[2])}  last ${ms(n.last)}`
      )
    }
    if (VERBOSE)
      for (const m of r.moves.filter((m) => m.name !== 'list').slice(0, 12))
        console.log(`       ${ms(m.t)} ${m.name.padEnd(7)} ${m.from} → ${m.to}`)
  }
  if (errors.length) console.log('page errors:', errors.slice(0, 3).join(' | '))
}
console.log(
  failed
    ? `\n${failed} opening(s) moved more than ${TOL} px`
    : `\nno record moved more than ${TOL} px`
)
process.exit(failed ? 1 : 0)
