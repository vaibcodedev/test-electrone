/**
 * «Тестовий режим» → «Набір даних»: writes a set of example records through the same public API the windows use
 * (validation, search index and links included). Only in the test profile — checked here and in SandboxService.
 * While a set is written, bookmarks are not read from the network; generated events carry no reminders.
 */
import type { Api } from '@shared/api'
import type { ProfileKind, SeedProgress, SeedSet } from '@shared/domain/sandbox'
import { SEED_SET_META, SEED_SETS } from '@shared/domain/sandbox'
import type { SeedLedger } from '../core/config-store'
import type { EventBus } from '../core/event-bus'
import { log } from '../core/logger'
import { addDays, startOfDay, UserError } from '../core/util'
import { DEMO, SEED_PLANS, type SeedContext, type SeedScale, type SeedStep } from './seed'

/** Ledger key of a set: `demo` kept from «Заповнити демо-даними», so old test databases still count. */
export const seedKey = (set: SeedSet): string => (set === 'demo' ? 'demo' : `seed:${set}`)

/** Lets IPC (progress, other windows) through every this many created records. */
const BREATHE_EVERY = 20

export interface SeedDeps {
  api: () => Api
  ledger: SeedLedger
  bus: Pick<EventBus, 'dataChanged'>
  /** Everything ctx needs that isn't the API (dates, palette, limits, pictures, the work folder, backdating). */
  context: Omit<SeedContext, 'api' | 'put' | 'ids' | 'add' | 'scale' | 'at' | 'month'>
  /** Mutes reading bookmark sites; returns the unmute. */
  muteLinkMeta: () => () => void
}

/** Local `hour`:`minute`, `days` from today (DST-safe: addDays, not + n * DAY_MS). */
export function at(days: number, hour = 12, minute = 0): number {
  const d = new Date(addDays(startOfDay(Date.now()), days))
  d.setHours(hour, minute, 0, 0)
  return d.getTime()
}

/** yyyy-mm, `offset` months from this one. */
export function monthAhead(offset: number): string {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export class SeedService {
  private progress: SeedProgress | null = null

  constructor(private readonly deps: SeedDeps) {}

  /** The sets already in this test database. */
  seeded(): SeedSet[] {
    return SEED_SETS.filter((s) => s !== 'empty' && this.deps.ledger.isSeeded(seedKey(s)))
  }

  current(): SeedProgress | null {
    return this.progress
  }

  async fill(profile: ProfileKind, set: SeedSet): Promise<{ created: number }> {
    if (profile !== 'sandbox') throw new UserError('Набори даних додаються лише в тестовому режимі')
    if (set === 'empty')
      throw new UserError('Порожня база — це «Заповнити заново» з набором «Порожня».')
    if (this.progress) throw new UserError('Набір уже заповнюється — зачекайте')
    const { ledger, bus } = this.deps
    const label = SEED_SET_META[set].label
    if (ledger.isSeeded(seedKey(set)))
      throw new UserError(`Набір «${label}» уже додано. Щоб почати спочатку — «Заповнити заново».`)
    // «Багато» lies over «Звичайна».
    const withDemo = set === 'many' && !ledger.isSeeded(seedKey('demo'))
    const plan = SEED_PLANS[set]
    const steps: { step: SeedStep; scale: SeedScale }[] = [
      ...(withDemo ? DEMO.map((step) => ({ step, scale: SEED_PLANS.demo.scale })) : []),
      ...plan.steps.map((step) => ({ step, scale: plan.scale }))
    ]
    this.progress = { set, done: 0, total: steps.length, step: steps[0]?.step.label ?? '' }
    const unmute = this.deps.muteLinkMeta()
    const started = Date.now()
    let created = 0
    const failed: string[] = []
    try {
      const pool = new Map<string, string[]>()
      for (const [i, { step, scale }] of steps.entries()) {
        this.progress = { set, done: i, total: steps.length, step: step.label }
        try {
          await step.run(this.context(scale, pool, () => created++))
        } catch (e) {
          // One section failing (a schema changed) leaves the rest: what was made stays and is shown.
          log.error(`[seed] ${set} / ${step.label}`, e)
          failed.push(step.label)
        }
      }
    } finally {
      unmute()
      this.progress = null
      ledger.markSeeded(seedKey(set))
      if (withDemo) ledger.markSeeded(seedKey('demo'))
      bus.dataChanged('all')
    }
    log.info(`[seed] ${set}: ${created} records in ${Date.now() - started} ms`)
    if (failed.length)
      throw new UserError(
        `Набір «${label}» додано не повністю (${failed.join(', ')}) — подробиці в журналі`
      )
    return { created }
  }

  private context(scale: SeedScale, pool: Map<string, string[]>, count: () => void): SeedContext {
    let made = 0
    return {
      ...this.deps.context,
      api: this.deps.api(),
      at,
      month: monthAhead,
      scale,
      put: (type, rec) => {
        if (!rec?.id) return
        const list = pool.get(type) ?? []
        list.push(rec.id)
        pool.set(type, list)
      },
      ids: (type) => pool.get(type) ?? [],
      add: async <T>(p: Promise<T>): Promise<T> => {
        const r = await p
        count()
        // The API is synchronous underneath: without a macrotask now and then the main process would not answer
        // the window (progress, scrolling) until the whole set is written.
        if (++made % BREATHE_EVERY === 0) await new Promise<void>((done) => setImmediate(done))
        return r
      }
    }
  }
}
