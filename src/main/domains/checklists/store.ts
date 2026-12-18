import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import {
  checklistItemInputSchema,
  type Checklist,
  type ChecklistItem,
  type ChecklistKind
} from '@shared/domain/checklists'
import { checklistItems, checklists } from '../../db/schema'
import type { Orm } from '../../db/client'
import { SoftRepository } from '../../core/soft-repository'
import { seedOnce, type SeedLedger } from '../../core/seed-once'
import type { EntityDescriptor } from '../../core/registry'
import { newId, UserError } from '../../core/util'
import type { ModuleContext } from '../context'
import { CHECKLIST_SEEDS } from '../checklist-seeds'

type ChecklistRow = typeof checklists.$inferSelect

/** Items of a «Скасувати» snapshot (see restoreItems): the same limits as an edited item. */
const snapshotItemsSchema = z
  .array(
    z.object({
      id: z.string().min(1).max(64),
      text: checklistItemInputSchema.shape.text,
      hint: checklistItemInputSchema.shape.hint,
      section: checklistItemInputSchema.shape.section,
      position: z.number().finite(),
      done: z.boolean(),
      doneAt: z.number().int().nullable()
    })
  )
  .max(10_000)

/** Checklists with their items: counts, snapshots, seeds. */
export abstract class ChecklistsStore {
  readonly descriptor: EntityDescriptor
  readonly repo: SoftRepository<ChecklistRow, Checklist>

  constructor(protected readonly m: ModuleContext) {
    this.descriptor = {
      type: 'checklist',
      table: checklists,
      searchDoc: (r) => {
        const items = m.db.orm
          .select({ text: checklistItems.text })
          .from(checklistItems)
          .where(eq(checklistItems.checklistId, r.id))
          .all()
        return { title: r.title, body: `${r.description}\n${items.map((i) => i.text).join('\n')}` }
      },
      summary: (r) => ({ title: r.title, subtitle: r.kind === 'template' ? 'Шаблон' : 'Запуск' }),
      exportBody: (r) => this.exportBody(r.id),
      // Items are added, removed, renamed and moved in the «Редагувати» mode: «Скасувати» rolls them back too.
      children: {
        snapshot: (id) =>
          this.db
            .select({
              id: checklistItems.id,
              text: checklistItems.text,
              hint: checklistItems.hint,
              section: checklistItems.section,
              position: checklistItems.position,
              done: checklistItems.done,
              doneAt: checklistItems.doneAt
            })
            .from(checklistItems)
            .where(eq(checklistItems.checklistId, id))
            .orderBy(asc(checklistItems.position))
            .all(),
        restore: (id, snap) => this.restoreItems(id, snap),
        // A tick is work on the run, not an edit of the list.
        ignore: ['done', 'doneAt']
      },
      // Created from a typed title now (saveModel 'auto'); empty «Новий чек-лист» of older versions go once. An
      // imported template or a run keeps the default title but has items: it is not an empty draft.
      oldDrafts: {
        titleField: 'title',
        titles: ['Новий чек-лист', 'Новый чек-лист'],
        contentFields: ['description'],
        hasChildren: (id) =>
          !!m.db.orm
            .select({ id: checklistItems.id })
            .from(checklistItems)
            .where(eq(checklistItems.checklistId, id))
            .limit(1)
            .get()
      }
    }
    this.repo = new SoftRepository(m.repo, this.descriptor, (r, tags) => ({
      ...r,
      kind: r.kind as ChecklistKind,
      tags,
      total: 0,
      done: 0
    }))
  }

  protected get db(): Orm {
    return this.m.db.orm
  }

  /** Markdown export: the items as a task list, under their sections (a hint goes on the next line). */
  private exportBody(id: string): string[] {
    const items = this.db
      .select()
      .from(checklistItems)
      .where(eq(checklistItems.checklistId, id))
      .orderBy(asc(checklistItems.position))
      .all()
    if (!items.length) return []
    const out: string[] = ['## Пункти', '']
    let section: string | null = items[0].section ? null : ''
    for (const item of items) {
      if (item.section !== section) {
        if (section !== null) out.push('')
        section = item.section
        out.push(`### ${section || 'Без розділу'}`, '')
      }
      out.push(`- [${item.done ? 'x' : ' '}] ${item.text}`)
      if (item.hint) out.push(`  ${item.hint.replace(/\n/g, '\n  ')}`)
    }
    return [...out, '']
  }

  protected withCounts(list: Checklist[]): Checklist[] {
    if (!list.length) return list
    const counts = this.db
      .select({
        id: checklistItems.checklistId,
        total: sql<number>`count(*)`,
        done: sql<number>`sum(${checklistItems.done})`
      })
      .from(checklistItems)
      .where(
        inArray(
          checklistItems.checklistId,
          list.map((c) => c.id)
        )
      )
      .groupBy(checklistItems.checklistId)
      .all()
    const byId = new Map(counts.map((c) => [c.id, c]))
    return list.map((c) => ({
      ...c,
      total: byId.get(c.id)?.total ?? 0,
      done: byId.get(c.id)?.done ?? 0
    }))
  }

  protected items(checklistId: string): ChecklistItem[] {
    return this.db
      .select()
      .from(checklistItems)
      .where(eq(checklistItems.checklistId, checklistId))
      .orderBy(asc(checklistItems.position))
      .all()
  }

  /**
   * «Скасувати»: items back as in the snapshot (inside the revert transaction). Ticks of the items that stayed
   * are kept; a removed item comes back with its id and tick. The snapshot came from the renderer: checked.
   */
  private restoreItems(checklistId: string, snap: unknown): void {
    const parsed = snapshotItemsSchema.safeParse(snap)
    if (!parsed.success) throw new UserError('Знімок пунктів пошкоджено — зміни не скасовано')
    const wanted = new Map(parsed.data.map((i) => [i.id, i]))
    const current = new Set(this.items(checklistId).map((i) => i.id))
    const gone = [...current].filter((id) => !wanted.has(id))
    if (gone.length) this.db.delete(checklistItems).where(inArray(checklistItems.id, gone)).run()
    for (const item of wanted.values()) {
      const { id, text, hint, section, position } = item
      if (current.has(id)) {
        this.db
          .update(checklistItems)
          .set({ text, hint, section, position })
          .where(eq(checklistItems.id, id))
          .run()
        continue
      }
      // An id taken by another checklist's item is not ours to overwrite.
      const taken = this.db
        .select({ id: checklistItems.id })
        .from(checklistItems)
        .where(eq(checklistItems.id, id))
        .get()
      if (!taken)
        this.db
          .insert(checklistItems)
          .values({ ...item, checklistId })
          .run()
    }
  }

  protected one(id: string): Checklist {
    return this.withCounts([this.repo.getOrThrow(id)])[0]
  }

  /** The timer runs on a run of a checklist, not on a template (a template is a plan, nobody works on it). */
  timerRefusal(id: string): string | null {
    return this.repo.row(id)?.kind === 'template'
      ? 'Таймер можна вмикати лише на запуску чек-листа, а не на шаблоні'
      : null
  }

  protected reindex(id: string): void {
    const row = this.repo.row(id)
    if (row) {
      this.m.repo.search.indexRow('checklist', row)
      this.repo.touch(id)
    }
  }

  /** Creates the built-in templates once, on an empty database. */
  seedIfEmpty(ledger: SeedLedger): void {
    seedOnce(
      ledger,
      'checklists',
      () => !!this.db.select({ id: checklists.id }).from(checklists).limit(1).get(),
      () => this.seed()
    )
  }

  private seed(): void {
    this.m.db.tx(() => {
      for (const seed of CHECKLIST_SEEDS) {
        const list = this.repo.insert({
          title: seed.title,
          description: seed.description,
          kind: 'template',
          templateId: null,
          projectId: null
        })
        let pos = 0
        for (const section of seed.sections) {
          for (const item of section.items) {
            const [text, hint = ''] = Array.isArray(item) ? item : [item]
            this.db
              .insert(checklistItems)
              .values({
                id: newId(),
                checklistId: list.id,
                text,
                hint,
                section: section.title,
                done: false,
                position: pos++
              })
              .run()
          }
        }
        this.reindex(list.id)
      }
    })
  }

  /** Count of checklist items completed per day (for the dashboard activity strip). */
  doneSince(from: number): { doneAt: number }[] {
    return (
      this.db
        .select({ doneAt: checklistItems.doneAt })
        .from(checklistItems)
        // Ticks of a checklist in the trash don't count as done work.
        .innerJoin(checklists, eq(checklists.id, checklistItems.checklistId))
        .where(and(isNull(checklists.deletedAt), sql`${checklistItems.doneAt} >= ${from}`))
        .all() as { doneAt: number }[]
    )
  }
}
