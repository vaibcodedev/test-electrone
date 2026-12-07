/**
 * Test data sets («Тестовий режим» → «Набір даних» and the screenshot scripts in scripts/fixtures.mjs).
 *
 * The files sparse.ts, extreme.ts and extreme-money.ts are also loaded by plain Node (type stripping) from the
 * scripts: they may import only types (`import type`, never `import { type … }`) and get every value — dates, the
 * palette, the limits — from the context.
 */
import type { Api } from '@shared/api'
import type { MAX } from '@shared/domain/limits'

/** How many records a generated section makes: `states` — one of each state, `many` — the big lists. */
export interface SeedScale {
  kind: 'states' | 'many'
  /** Main (virtualized, paged by 100) lists: ideas, notes, words, expenses… */
  list: number
  /** Smaller lists: clients, debts, plans, templates… */
  side: number
  /** Children inside one record: cards in a column, payments of a project, debt history, checklist items… */
  nested: number
}

export interface SeedContext {
  api: Api
  /** Local `hour`:`minute`, `days` from today (DST-safe). */
  at(days: number, hour?: number, minute?: number): number
  /** yyyy-mm, `offset` months from this one. */
  month(offset: number): string
  /** The user colour palette (shared/colors PALETTE). */
  palette: readonly string[]
  /** Text limits (shared/domain/limits MAX). */
  max: typeof MAX
  /** A small PNG made in code (no files in the repository, no network). */
  png(seed: number, width?: number, height?: number): Uint8Array<ArrayBuffer>
  /** Remembers a record: the last one per type is returned to the scripts, all of them feed `ids`. */
  put(type: string, rec: { id: string } | null | undefined): void
  ids(type: string): string[]
  /** Counts a created record (and lets the main process breathe now and then). */
  add<T>(p: Promise<T>): Promise<T>
  scale: SeedScale
  /** A folder inside the test data for «Локальні проєкти» (removed with the test data). */
  workDir: string
  /**
   * Main only: moves a date the API stamps with «now» into the past, so charts and «Підсумки тижня» get a history
   * of several weeks. The scripts have no such call (they skip it).
   */
  backdate?(target: BackdateTarget, id: string, at: number): void
}

export type BackdateTarget =
  | 'ideaCreated'
  | 'noteCreated'
  | 'cardCompleted'
  | 'checkDone'
  | 'wordReviewed'
  | 'wordDue'
  | 'applicationApplied'

export interface SeedStep {
  /** The section, shown as progress: «Ідеї», «Гроші»… */
  label: string
  run(ctx: SeedContext): Promise<void>
}
