import { and, eq, inArray, isNull, type SQL } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { DRAFT_TITLES, isAiPrivate, type EntityType } from '@shared/entity-types'
import { aiSafeText } from '@shared/wikilinks'
import type { EntityRef, EntitySummary } from '@shared/domain/common'
import type { DbContext } from '../db/client'
import type { ImpactPart } from './delete-impact'

/** Any table with the standard soft-delete columns. */
export type SoftTable = SQLiteTable & {
  id: SQLiteColumn
  createdAt: SQLiteColumn
  updatedAt: SQLiteColumn
  deletedAt: SQLiteColumn
}

// Intentionally untyped: descriptors of every table read their own columns from it (typing it per table means
// a generic descriptor and an erased registry). Kept as the one `any` of the registry.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyRow = Record<string, any> & {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

/**
 * Describes how a module's table plugs into cross-cutting features.
 * Search, trash, pins, links, tags and export work with any registered descriptor (Open/Closed).
 */
export interface EntityDescriptor {
  type: EntityType
  table: SoftTable
  /**
   * Text indexed by global search. `body` is the record's own text — also what the chat ШІ, tag suggestions and
   * «Згадки» read. `indexOnly` is found by search but never leaves for an AI provider: the labels and hosts of a
   * client's credentials (an IP of their server must not go to a cloud model with the client's record).
   */
  searchDoc(row: AnyRow): { title: string; body: string; indexOnly?: string }
  /** Title/subtitle shown in pins, links, trash, search. */
  summary(row: AnyRow): { title: string; subtitle?: string }
  /** Entities that live and die with this one (cards of a board…). */
  dependents?(id: string): EntityRef[]
  /**
   * For dependents: the row is alive only while its parent is (a card of a board in the trash keeps
   * deletedAt = null, so it can't appear in the trash on its own). Applied everywhere through `live()`.
   */
  aliveWhere?: SQL
  /** Why a restore from the trash stays hidden by aliveWhere: what to restore first. */
  parentHint?: string
  /**
   * What deleting these records takes along (rows that live and die with them: a project's accesses and payment
   * stages, a debt's history) or leaves without them (`detach`: a client's projects). Ids of those rows, so one
   * owned by two records in the trash counts once; only counts leave main (`trash.impact`). Time and files of the
   * record and its `dependents` are counted by the trash itself. Required of every entity with dependent data:
   * the confirmations of «У кошик», «Видалити назавжди» and «Очистити кошик» say what goes.
   */
  deleteImpact?(ids: string[]): ImpactPart[]
  /** Extra cleanup on permanent deletion (files on disk…). */
  onPurge?(row: AnyRow): void
  /** After a restore from the trash, inside its transaction (re-attach dependents, fix references). Throwing rolls the restore back. */
  onRestore?(row: AnyRow): void
  /** After «Скасувати» rolled the row back to a snapshot: undo side effects the edits had (mirrors, links). */
  afterRevert?(row: AnyRow, before: AnyRow): void
  /** File columns (relative path in <data>/files) and the columns that describe that file (size, colours…). */
  fileFields?: Record<string, string[]>
  /** Columns the app changes on its own (counters, SRS state, reminders): never reverted, not exported. */
  systemFields?: string[]
  /**
   * Child rows edited in the «Редагувати» mode together with the record (checklist items): part of its
   * snapshot, compared by «Зберегти зміни?» and rolled back by «Скасувати». `restore` runs inside the revert
   * transaction and must check the snapshot (it comes back from the renderer). `ignore` — child fields
   * changed outside the edit (ticks of a run): never a change, never rolled back.
   */
  children?: {
    snapshot(id: string): unknown
    restore(id: string, snap: unknown): void
    ignore?: string[]
  }
  /**
   * The record's main Markdown text and its limit (the module's schema): «Додати текст» of the chat ШІ appends
   * to it. Types without it are never changed that way.
   */
  textField?: { column: string; max: number }
  /**
   * Never leaves for an AI provider in any form (debts: names of creditors, amounts, notes): the chat ШІ neither reads
   * nor finds nor edits it, tag suggestions refuse it. Found by Ctrl+K like any record. Checked through `aiVisible`.
   */
  aiPrivate?: true
  /** Extra markdown appended to the record's file in the Markdown export (a board's columns and cards…). */
  exportBody?(row: AnyRow): string[]
  /**
   * Draft detection: the title column and the content columns that must all be empty.
   * Types without it never count as drafts.
   */
  draft?: DraftSpec
  /**
   * A type now created from a typed title (`saveModel: 'auto'`) whose older versions made empty «Нова …» drafts:
   * those left in a base are moved to the trash once after the update (OldDraftSweep), restorable from there.
   */
  oldDrafts?: DraftSpec & {
    /** The default titles of older versions; a record with no title at all counts too. */
    titles: readonly string[]
  }
}

export interface DraftSpec {
  titleField: string
  contentFields: string[]
  /** Child rows (checklist items…) make the record non-empty even when its own columns are untouched. */
  hasChildren?: (id: string) => boolean
}

/** Never edited since creation, default title, no content → an empty draft (see DRAFT_TITLES). */
export function isDraft(d: EntityDescriptor, row: AnyRow): boolean {
  return !!d.draft && isEmptyDraft(d.draft, DRAFT_TITLES[d.type] ?? [], row)
}

/** An empty «Нова …» of an older version (see `oldDrafts`): its default title or none, never edited, no content. */
export function isOldDraft(d: EntityDescriptor, row: AnyRow): boolean {
  return !!d.oldDrafts && isEmptyDraft(d.oldDrafts, ['', ...d.oldDrafts.titles], row)
}

function isEmptyDraft(spec: DraftSpec, titles: readonly string[], row: AnyRow): boolean {
  if (row.deletedAt) return false
  if (!titles.includes(String(row[spec.titleField] ?? '').trim())) return false
  if (row.createdAt !== row.updatedAt) return false
  const empty = spec.contentFields.every((f) => {
    const v = row[f]
    // A JSON list column (a template's text versions) is empty as [].
    return (
      v === null ||
      v === undefined ||
      (typeof v === 'string' && !v.trim()) ||
      (Array.isArray(v) && v.length === 0)
    )
  })
  return empty && !spec.hasChildren?.(row.id)
}

export class EntityRegistry {
  private readonly map = new Map<EntityType, EntityDescriptor>()

  constructor(private readonly ctx: DbContext) {}

  register(descriptor: EntityDescriptor): void {
    this.map.set(descriptor.type, descriptor)
  }

  get(type: EntityType): EntityDescriptor {
    const d = this.map.get(type)
    if (!d) throw new Error(`Entity type not registered: ${type}`)
    return d
  }

  all(): EntityDescriptor[] {
    return [...this.map.values()]
  }

  /** May the record of this type go to an AI provider (chat ШІ, tag suggestions)? Unknown types — no. */
  aiVisible(type: EntityType): boolean {
    const d = this.map.get(type)
    return !!d && !d.aiPrivate && !isAiPrivate(type)
  }

  /**
   * The record's own text for an AI provider: searchDoc's title and body (never `indexOnly`), only for a live record of
   * a type that is not `aiPrivate`. Every AI path reads records through this.
   */
  aiText(ref: EntityRef): { title: string; body: string } | null {
    if (!this.aiVisible(ref.type)) return null
    const row = this.findRow(ref)
    if (!row) return null
    const { title, body } = this.get(ref.type).searchDoc(row)
    // A link to a debt inside this record must not carry the debt's name out.
    return { title: aiSafeText(title), body: aiSafeText(body) }
  }

  /** Not in the trash and (for dependents) the parent isn't either. */
  live(d: EntityDescriptor): SQL {
    return d.aliveWhere ? and(isNull(d.table.deletedAt), d.aliveWhere)! : isNull(d.table.deletedAt)
  }

  findRow(ref: EntityRef, opts: { withDeleted?: boolean } = {}): AnyRow | undefined {
    const d = this.get(ref.type)
    const { table } = d
    const where = opts.withDeleted ? eq(table.id, ref.id) : and(eq(table.id, ref.id), this.live(d))
    return this.ctx.orm.select().from(table).where(where).get() as AnyRow | undefined
  }

  /** Which of the ids of a type are alive (`live(d)`): ids only, no row bodies. Unknown type → empty. */
  liveIds(type: EntityType, ids: string[]): Set<string> {
    const d = this.map.get(type)
    const alive = new Set<string>()
    if (!d) return alive
    // Chunks of 500: SQLite caps the number of bound variables in one statement.
    for (let i = 0; i < ids.length; i += 500) {
      const rows = this.ctx.orm
        .select({ id: d.table.id })
        .from(d.table)
        .where(and(inArray(d.table.id, ids.slice(i, i + 500)), this.live(d)))
        .all() as { id: string }[]
      for (const r of rows) alive.add(r.id)
    }
    return alive
  }

  /** Resolves many refs to summaries in one query per type; missing/deleted ones are dropped. */
  summarize(refs: EntityRef[], opts: { withDeleted?: boolean } = {}): EntitySummary[] {
    const byType = new Map<EntityType, string[]>()
    for (const r of refs) {
      const list = byType.get(r.type) ?? []
      list.push(r.id)
      byType.set(r.type, list)
    }
    const found = new Map<string, EntitySummary>()
    for (const [type, ids] of byType) {
      const d = this.map.get(type)
      if (!d) continue
      const where = opts.withDeleted
        ? inArray(d.table.id, ids)
        : and(inArray(d.table.id, ids), this.live(d))
      const rows = this.ctx.orm.select().from(d.table).where(where).all() as AnyRow[]
      for (const row of rows) {
        found.set(`${type}:${row.id}`, {
          type,
          id: row.id,
          ...d.summary(row),
          updatedAt: row.updatedAt,
          deletedAt: row.deletedAt
        })
      }
    }
    return refs.map((r) => found.get(`${r.type}:${r.id}`)).filter((s): s is EntitySummary => !!s)
  }
}
