import { and, eq } from 'drizzle-orm'
import type { EntityRef } from '@shared/domain/common'
import { log } from '../core/logger'
import { hasTraces } from '../core/traces'
import { isOldDraft, type AnyRow, type EntityRegistry } from '../core/registry'
import { SoftRepository, type RepositoryDeps } from '../core/soft-repository'
import type { SeedLedger } from '../core/seed-once'

/** The ledger key: the sweep ran on this installation (config.json `seeded`). */
export const OLD_DRAFTS_SWEPT = 'old-drafts-swept'

/**
 * Once after the update to the auto-save model: the empty «Нова нотатка», «Новий сніпет»… that older versions left in
 * a base (they were made by «+ Створити» and only discarded on leaving the record) go to the trash, where they can be
 * restored for 30 days. A record goes only when nothing in it was ever touched: its type's old default title (or
 * none), never edited (createdAt = updatedAt), its content columns empty (`oldDrafts` of the descriptor), and nothing
 * attached — no tags, links, files, pins, time, and no other record mentions it.
 */
export class OldDraftSweep {
  constructor(
    private readonly deps: {
      repo: RepositoryDeps
      registry: EntityRegistry
      mentions: { list(ref: EntityRef): unknown[] }
      ledger: SeedLedger
    }
  ) {}

  /** The number of records moved to the trash; 0 on every start after the first. */
  run(): number {
    const { registry, ledger, repo: deps } = this.deps
    if (ledger.isSeeded(OLD_DRAFTS_SWEPT)) return 0
    let moved = 0
    for (const d of registry.all()) {
      if (!d.oldDrafts) continue
      const rows = deps.ctx.orm
        .select()
        .from(d.table)
        .where(and(registry.live(d), eq(d.table.createdAt, d.table.updatedAt)))
        .all() as AnyRow[]
      const empty = rows.filter(
        (r) => isOldDraft(d, r) && this.untouched({ type: d.type, id: r.id })
      )
      if (!empty.length) continue
      // The trash of every module: deletedAt, out of search, dependents with it (SoftRepository.softDelete).
      const trash = new SoftRepository(deps, d, (r) => r)
      deps.ctx.tx(() => empty.forEach((r) => trash.softDelete(r.id)))
      moved += empty.length
    }
    ledger.markSeeded(OLD_DRAFTS_SWEPT)
    if (moved) log.info('[startup] empty drafts of older versions moved to the trash:', moved)
    return moved
  }

  private untouched(ref: EntityRef): boolean {
    return !hasTraces(this.deps.repo.ctx.orm, ref) && !this.deps.mentions.list(ref).length
  }
}
