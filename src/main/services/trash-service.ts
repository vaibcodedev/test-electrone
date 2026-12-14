import { and, eq, isNotNull, isNull, lt, desc, count as sqlCount } from 'drizzle-orm'
import { z } from 'zod'
import type { TrashApi } from '@shared/api'
import { entityRefSchema, pageSchema, type EntityRef } from '@shared/domain/common'
import type { ImpactItem, TrashItem } from '@shared/domain/system'
import type { EntityType } from '@shared/entity-types'
import { log } from '../core/logger'
import type { DbContext } from '../db/client'
import { hasTraces } from '../core/traces'
import { isDraft, type AnyRow, type EntityRegistry, type EntityDescriptor } from '../core/registry'
import { DAY_MS, now, NotFoundError, UserError } from '../core/util'
import type { TagService } from './tag-service'
import type { LinkService } from './link-service'
import type { PinService } from './pin-service'
import type { AttachmentService } from './attachment-service'
import type { SearchIndex } from './search-index'
import type { FileStorage } from './file-storage'
import type { EventBus } from '../core/event-bus'
import { impactOf } from './trash-impact'

export const TRASH_TTL_MS = 30 * DAY_MS

const discardDraftSchema = entityRefSchema.extend({ openedAt: z.number().int().optional() })

/** Trash: lists soft-deleted entities, restores them, and purges them permanently (with all their traces). */
export class TrashService {
  constructor(
    private readonly ctx: DbContext,
    private readonly registry: EntityRegistry,
    private readonly cleaners: {
      /** Time records of the owner (TimerService): kept while it is in the trash, gone with the purge. */
      time: { clearFor(ref: EntityRef): void }
      tags: TagService
      links: LinkService
      pins: PinService
      attachments: AttachmentService
      search: SearchIndex
      files: FileStorage
    }
  ) {}

  /** Number of items in the trash (header «Очистити кошик» count without loading every page). */
  count(): number {
    let n = 0
    for (const d of this.registry.all()) {
      n +=
        this.ctx.orm
          .select({ n: sqlCount() })
          .from(d.table)
          .where(isNotNull(d.table.deletedAt))
          .get()?.n ?? 0
    }
    return n
  }

  /**
   * Paged across all entity tables, newest deletion first. Each table contributes at most offset+limit
   * (id, deletedAt) pairs via SQL; full rows are loaded only for the requested page.
   */
  page(limit?: number, offset = 0): TrashItem[] {
    if (!limit) return this.list().slice(offset)
    const want = offset + limit
    const keys: { d: EntityDescriptor; id: string; deletedAt: number }[] = []
    for (const d of this.registry.all()) {
      const rows = this.ctx.orm
        .select({ id: d.table.id, deletedAt: d.table.deletedAt })
        .from(d.table)
        .where(isNotNull(d.table.deletedAt))
        .orderBy(desc(d.table.deletedAt))
        .limit(want)
        .all() as { id: string; deletedAt: number }[]
      for (const r of rows) keys.push({ d, id: r.id, deletedAt: r.deletedAt })
    }
    keys.sort((a, b) => b.deletedAt - a.deletedAt)
    const items: TrashItem[] = []
    for (const k of keys.slice(offset, want)) {
      const row = this.registry.findRow({ type: k.d.type, id: k.id }, { withDeleted: true })
      if (!row) continue
      items.push({
        type: k.d.type,
        id: row.id,
        ...k.d.summary(row),
        updatedAt: row.updatedAt,
        deletedAt: row.deletedAt!,
        purgeAt: row.deletedAt! + TRASH_TTL_MS
      })
    }
    return items
  }

  /**
   * What deleting the record takes along or leaves without it (trash-impact.ts); without `ref` — what «Очистити
   * кошик» takes along with everything in the trash (what only stays without its record is left out there).
   */
  impact(ref?: EntityRef): ImpactItem[] {
    return impactOf(this.ctx.orm, this.registry, ref)
  }

  list(): TrashItem[] {
    const items: TrashItem[] = []
    for (const d of this.registry.all()) {
      const rows = this.ctx.orm
        .select()
        .from(d.table)
        .where(isNotNull(d.table.deletedAt))
        .all() as AnyRow[]
      for (const row of rows) {
        items.push({
          type: d.type,
          id: row.id,
          ...d.summary(row),
          updatedAt: row.updatedAt,
          deletedAt: row.deletedAt!,
          purgeAt: row.deletedAt! + TRASH_TTL_MS
        })
      }
    }
    return items.sort((a, b) => b.deletedAt - a.deletedAt)
  }

  restore(ref: EntityRef): void {
    const d = this.registry.get(ref.type)
    const row = this.ctx.tx(() => {
      const restored = this.ctx.orm
        .update(d.table)
        .set({ deletedAt: null, updatedAt: now() })
        .where(and(eq(d.table.id, ref.id), isNotNull(d.table.deletedAt)))
        .returning()
        .get() as AnyRow | undefined
      if (!restored) throw new NotFoundError(ref.type, ref.id)
      // A card whose board is still in the trash would vanish (hidden by aliveWhere) while the UI says «restored».
      if (d.aliveWhere && !this.registry.findRow(ref))
        throw new UserError(d.parentHint ?? 'Спершу відновіть запис, до якого це належить')
      if (!d.onRestore) return restored
      // The hook may change the row itself (a card moved to another column): index what it left.
      d.onRestore(restored)
      return this.registry.findRow(ref) ?? restored
    })
    this.cleaners.search.indexRow(ref.type, row)
    for (const dep of d.dependents?.(ref.id) ?? []) {
      const depRow = this.registry.findRow(dep)
      if (depRow) this.cleaners.search.indexRow(dep.type, depRow)
    }
  }

  /**
   * Permanently deletes an entity, its dependents and every polymorphic trace (time, tags, links, pins, files, index).
   * true — the record was there and is gone now (false: already gone, e.g. with its parent a moment ago).
   */
  purge(ref: EntityRef): boolean {
    const d = this.registry.get(ref.type)
    const row = this.registry.findRow(ref, { withDeleted: true })
    if (!row) return false
    const dependents = d.dependents?.(ref.id) ?? []
    // Files are deleted only after the DB transaction commits (FileStorage.afterCommit).
    return this.cleaners.files.afterCommit(() =>
      this.ctx.tx(() => {
        for (const dep of dependents) this.clearTraces(dep)
        this.clearTraces(ref)
        d.onPurge?.(row)
        return this.ctx.orm.delete(d.table).where(eq(d.table.id, ref.id)).run().changes > 0
      })
    )
  }

  private clearTraces(ref: EntityRef): void {
    this.cleaners.time.clearFor(ref)
    this.cleaners.tags.clearFor(ref.type, ref.id)
    this.cleaners.links.clearFor(ref)
    this.cleaners.pins.clearFor(ref)
    this.cleaners.attachments.clearFor(ref)
    this.cleaners.search.remove(ref.type, ref.id)
  }

  /**
   * «Очистити кошик»: a record whose purge is refused for a reason (UserError — e.g. a finance plan needs a rate first)
   * stays in the trash, the rest still go; the reason is said once at the end. Counts only records really deleted:
   * cards that went with their board a moment ago are not counted twice.
   */
  empty(): number {
    let count = 0
    let kept: UserError | null = null
    for (const item of this.list()) {
      try {
        if (this.purge(item)) count++
      } catch (e) {
        if (!(e instanceof UserError)) throw e
        kept ??= e
      }
    }
    if (kept) throw new UserError(`Видалено не все: ${kept.message}`)
    return count
  }

  /**
   * Closing an empty draft (default title, never edited, no content) deletes it for good — no trash entry.
   * The renderer calls this a moment after the editor closes; the check runs here, so a late autosave wins.
   */
  discardDraft(ref: EntityRef, openedAt?: number): boolean {
    const d = this.registry.get(ref.type)
    const row = this.registry.findRow(ref)
    if (!row || !isDraft(d, row) || hasTraces(this.ctx.orm, ref)) return false
    // «+ Створити» right after leaving hands the same draft out again (SoftRepository.insert stamps createdAt):
    // the late discard of the editor that left it must not delete what the new one shows.
    if (openedAt !== undefined && row.createdAt > openedAt) return false
    this.purge(ref)
    return true
  }

  /**
   * «Скасувати» on a record created a moment ago: it is removed for good with everything attached to it,
   * whatever was typed — the user said «don't create it». Guarded to records from the last day, so a
   * stale or wrong call can't wipe old data.
   */
  discardNew(ref: EntityRef): boolean {
    const row = this.registry.findRow(ref)
    if (!row || now() - row.createdAt > DAY_MS) return false
    this.purge(ref)
    return true
  }

  /** Startup: drafts left over from earlier sessions (app closed with a draft open) older than an hour. */
  purgeStaleDrafts(): number {
    const cutoff = now() - 3600_000
    let count = 0
    for (const d of this.registry.all()) {
      if (!d.draft) continue
      const rows = this.ctx.orm
        .select()
        .from(d.table)
        .where(
          and(
            isNull(d.table.deletedAt),
            eq(d.table.createdAt, d.table.updatedAt),
            lt(d.table.createdAt, cutoff)
          )
        )
        .all() as AnyRow[]
      for (const r of rows) {
        if (!isDraft(d, r) || hasTraces(this.ctx.orm, { type: d.type, id: r.id })) continue
        if (this.purgeQuietly(d.type, r.id)) count++
      }
    }
    return count
  }

  /** Called on startup and every 6 hours: removes everything older than 30 days. */
  purgeExpired(): number {
    const cutoff = now() - TRASH_TTL_MS
    let count = 0
    for (const d of this.registry.all()) {
      const rows = this.ctx.orm
        .select({ id: d.table.id })
        .from(d.table)
        .where(and(isNotNull(d.table.deletedAt), lt(d.table.deletedAt, cutoff)))
        .all() as { id: string }[]
      for (const r of rows) if (this.purgeQuietly(d.type, r.id)) count++
    }
    return count
  }

  /** Background cleanup: one record that fails to purge is logged and skipped, the rest still go. */
  private purgeQuietly(type: EntityType, id: string): boolean {
    try {
      return this.purge({ type, id })
    } catch (e) {
      log.warn('[trash] purge failed', type, id, e)
      return false
    }
  }

  api(bus: EventBus): TrashApi {
    return {
      list: async (args) => {
        const p = pageSchema.parse(args ?? {})
        return this.page(p.limit, p.offset)
      },
      count: async () => this.count(),
      impact: async (ref) => this.impact(ref ? entityRefSchema.parse(ref) : undefined),
      restore: async (ref) => {
        this.restore(entityRefSchema.parse(ref))
        bus.dataChanged('all')
      },
      // The list may be stale (restored in another window meanwhile): «Видалити назавжди» never hits a live record.
      purge: async (ref) => {
        const r = entityRefSchema.parse(ref)
        const row = this.registry.findRow(r, { withDeleted: true })
        if (row && row.deletedAt == null)
          throw new UserError('Запис уже не в кошику — оновіть список')
        this.purge(r)
      },
      empty: async () => this.empty(),
      discardDraft: async (ref) => {
        const { openedAt, ...r } = discardDraftSchema.parse(ref)
        return this.discardDraft(r, openedAt)
      },
      discardNew: async (ref) => this.discardNew(entityRefSchema.parse(ref))
    }
  }
}
