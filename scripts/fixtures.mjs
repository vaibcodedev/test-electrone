import { PALETTE } from '../src/shared/colors.ts'
import { MAX } from '../src/shared/domain/limits.ts'
import { EXTREME_MONEY_STEPS } from '../src/main/services/seed/extreme-money.ts'
import { EXTREME_STEPS } from '../src/main/services/seed/extreme.ts'
import { mockPng } from '../src/main/services/seed/png.ts'
import { SPARSE_STEPS } from '../src/main/services/seed/sparse.ts'

/**
 * Test data for UI audits and screenshot runs (scripts/snap-all.mjs, audit-*.mjs). The barely filled and the
 * at-the-limit records are the same steps «Тестовий режим» writes (one source: src/main/services/seed).
 * Every function takes `rpc(path, arg) → data` (throws nothing; failed calls are logged and return null),
 * so a schema change in one module never stops a whole screenshot run.
 */

/** Wraps the raw `window.vault.rpc` caller: returns data or null, logs failures once per path. */
export function makeRpc(raw, label = 'fixtures') {
  return async (path, arg) => {
    const r = await raw(path, arg)
    if (!r?.ok) {
      console.log(`[${label}] ${path}: ${r?.error ?? 'no response'}`)
      return null
    }
    return r.data
  }
}

/** yyyy-mm, `n` months from now. */
const monthAhead = (n) => {
  const d = new Date()
  const m = new Date(d.getFullYear(), d.getMonth() + n, 1)
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`
}

/** Local `hour`:`minute`, `days` from today (the Date constructor keeps it DST-safe). */
const at = (days, hour = 12, minute = 0) => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, hour, minute).getTime()
}

/** `api.ns.method(arg)` → `rpc('ns.method', arg)`: the shape the shared seed steps call. */
const apiOf = (rpc) =>
  new Proxy(
    {},
    { get: (_, ns) => new Proxy({}, { get: (_, m) => (arg) => rpc(`${ns}.${m}`, arg) }) }
  )

/**
 * Runs seed steps shared with «Тестовий режим» (src/main/services/seed, loaded through Node's type stripping) over
 * the screenshot run's RPC. A failed call returns null (makeRpc logs it); a step that trips over it is logged and
 * the next one runs. Returns type → id of the last record of each type.
 */
async function runSteps(steps, rpc, label) {
  const ids = {}
  const pool = {}
  const ctx = {
    api: apiOf(rpc),
    at,
    month: monthAhead,
    palette: PALETTE,
    max: MAX,
    png: mockPng,
    put: (type, rec) => {
      if (!rec?.id) return
      ids[type] = rec.id
      ;(pool[type] ??= []).push(rec.id)
    },
    ids: (type) => pool[type] ?? [],
    add: (p) => p,
    scale: { kind: 'states', list: 14, side: 8, nested: 6 },
    workDir: ''
  }
  for (const step of steps) {
    try {
      await step.run(ctx)
    } catch (e) {
      console.log(`[${label}] ${step.label}: ${e?.message ?? e}`)
    }
  }
  return ids
}

/** Records with only their required fields — how does a barely filled record read? Returns type → id. */
export const seedSparse = (rpc) => runSteps(SPARSE_STEPS, rpc, 'sparse')

/** Extreme content: titles at the limit, words without spaces, texts up to MAX, huge sums, long links. Returns type → id. */
export const seedMonsters = (rpc) =>
  runSteps([...EXTREME_STEPS, ...EXTREME_MONEY_STEPS], rpc, 'monsters')

/**
 * Designs need images: draws `count` UI-like mock screenshots on a canvas inside the app window and
 * imports them, so galleries and moodboards look like real use. `page` is the Playwright window.
 */
export async function seedDesigns(page, count = 6) {
  return page.evaluate(async (n) => {
    const palettes = [
      ['#0f1115', '#d4f542', '#2a2d33'],
      ['#f6f4ef', '#1f6feb', '#d9d4c7'],
      ['#111827', '#f472b6', '#374151'],
      ['#fafafa', '#16a34a', '#e5e7eb'],
      ['#1c1917', '#f59e0b', '#44403c'],
      ['#eef2ff', '#6366f1', '#c7d2fe']
    ]
    const made = []
    for (let i = 0; i < n; i++) {
      const [bg, accent, muted] = palettes[i % palettes.length]
      const c = document.createElement('canvas')
      c.width = 1200
      c.height = 800
      const g = c.getContext('2d')
      g.fillStyle = bg
      g.fillRect(0, 0, 1200, 800)
      g.fillStyle = muted
      g.fillRect(40, 30, 1120, 50)
      g.fillStyle = accent
      g.fillRect(60, 130, 520, 70)
      g.fillStyle = muted
      for (let r = 0; r < 3; r++) g.fillRect(60 + r * 370, 260, 340, 220)
      g.fillStyle = accent
      g.fillRect(60, 540, 200, 50)
      g.fillStyle = muted
      g.fillRect(60, 620, 1080, 140)
      const blob = await new Promise((res) => c.toBlob(res, 'image/png'))
      const data = new Uint8Array(await blob.arrayBuffer())
      const r = await window.vault.rpc('designs.importImage', {
        source: { kind: 'bytes', name: `mock-${i + 1}.png`, mime: 'image/png', data },
        input: {
          title: i % 3 === 0 ? '' : `Макет ${i + 1}`,
          kind: ['site', 'landing', 'shop', 'app', 'dashboard', 'other'][i % 6]
        }
      })
      if (r.ok) made.push(r.data.id)
    }
    return made
  }, count)
}

/** One existing record id per entity type (the demo seed's), for «normal» detail screenshots. */
export async function demoIds(rpc, exclude = new Set()) {
  const LISTS = {
    idea: ['ideas.list', {}],
    board: ['boards.list', {}],
    card: ['cards.due', { from: 0, to: 9e15 }],
    claude: ['claude.list', {}],
    library: ['libraries.list', {}],
    component: ['components.list', {}],
    design: ['designs.list', {}],
    moodboard: ['moodboards.list', {}],
    snippet: ['snippets.list', {}],
    client: ['clients.list', {}],
    project: ['projects.list', {}],
    checklist: ['checklists.list', { kind: 'template' }],
    problem: ['problems.list', {}],
    bookmark: ['bookmarks.list', {}],
    word: ['english.list', {}],
    event: ['events.list', {}],
    note: ['notes.list', {}],
    proposal: ['proposals.list', {}],
    template: ['templates.list', {}],
    case: ['cases.list', {}],
    redflag: ['redflags.list', {}],
    application: ['jobs.list', {}],
    company: ['jobs.companies', {}],
    question: ['jobs.questions', {}]
  }
  const ids = {}
  for (const [type, [path, arg]] of Object.entries(LISTS)) {
    const list = await rpc(path, arg)
    const items = Array.isArray(list) ? list : (list?.items ?? [])
    const pick = items.find((x) => x?.id && !exclude.has(x.id))
    if (pick) ids[type] = pick.id
  }
  return ids
}

/**
 * The «Добірки» row over the design gallery at its fullest: 30 boards (2 in «Обране», 5 empty, the rest with
 * designs) — row of 12, «+N», arrows. Returns the new ids (to trash them afterwards).
 */
export async function seedManyMoodboards(rpc) {
  const designs = (await rpc('designs.list', { limit: 8 })) ?? []
  const ids = []
  for (let i = 0; i < 30; i++) {
    const board = await rpc('moodboards.create', { title: `Добірка для ряду ${i + 1}` })
    if (!board) continue
    ids.push(board.id)
    if (i >= 25 || !designs.length) continue // the last five stay empty
    const picked = designs
      .slice(i % designs.length, (i % designs.length) + 1 + (i % 4))
      .map((d) => d.id)
    await rpc('moodboards.addDesigns', { moodboardId: board.id, designIds: picked })
    if (i < 2)
      await rpc('pins.toggle', { ref: { type: 'moodboard', id: board.id }, kind: 'favorite' })
  }
  return ids
}

/** «Добірок поки немає» with designs in the gallery: every live board to the trash; returns a restore. */
export async function hideMoodboards(rpc) {
  const ids = ((await rpc('moodboards.list', {})) ?? []).map((b) => b.id)
  for (const id of ids) await rpc('moodboards.remove', id)
  return async () => {
    for (const id of ids) await rpc('trash.restore', { type: 'moodboard', id })
  }
}
