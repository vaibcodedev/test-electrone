import { count, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { favoriteFilter, pageSchema, withTagIds } from '@shared/domain/common'
import type { ChecklistsApi } from '@shared/api'
import {
  CHECKLIST_KINDS,
  checklistInputSchema,
  checklistItemInputSchema,
  checklistItemPatchSchema,
  checklistPatchSchema,
  instantiateSchema,
  checklistImportSchema
} from '@shared/domain/checklists'
import { checklistItems, checklists } from '../../db/schema'
import { newId, now, NotFoundError, UserError } from '../../core/util'
import { nextPosition, reorder } from '../../core/ordering'
import { idArg, orderedIds, splitTags, updateArgs } from '../context'
import { ChecklistsStore } from './store'

export class ChecklistsModule extends ChecklistsStore {
  api(): ChecklistsApi {
    const repo = this.repo
    return {
      list: async (args) => {
        const q = z
          .object({
            kind: z.enum(CHECKLIST_KINDS).optional(),
            search: z.string().max(200).optional(),
            tagId: idArg.optional(),
            ...favoriteFilter
          })
          .extend(pageSchema.shape)
          .parse(args ?? {})
        return this.withCounts(
          repo.listFavoritesFirst(
            [
              q.kind ? eq(checklists.kind, q.kind) : undefined,
              repo.hasTag(q.tagId),
              repo.onlyFavorites(q.favorite),
              repo.matches(q.search, [checklists.title, checklists.description])
            ],
            undefined,
            q.limit,
            q.offset
          )
        )
      },
      counts: async () => {
        const rows = this.db
          .select({ kind: checklists.kind, n: count() })
          .from(checklists)
          .where(isNull(checklists.deletedAt))
          .groupBy(checklists.kind)
          .all()
        return {
          template: rows.find((r) => r.kind === 'template')?.n ?? 0,
          run: rows.find((r) => r.kind === 'run')?.n ?? 0
        }
      },
      get: async (id) => {
        const c = repo.get(idArg.parse(id))
        if (!c) return null
        return { ...this.withCounts([c])[0], items: this.items(c.id) }
      },
      create: async (input) => {
        const [data, tagIds] = splitTags(checklistInputSchema.parse(input))
        return this.one(repo.insert({ ...data, templateId: null }, tagIds).id)
      },
      update: async (args) => {
        const { id, patch } = updateArgs(checklistPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch)
        repo.patch(id, data, tagIds)
        return this.one(id)
      },
      remove: async (id) => repo.softDelete(idArg.parse(id)),
      instantiate: async (input) => {
        const data = instantiateSchema.parse(input)
        const template = repo.rowOrThrow(data.templateId)
        if (template.kind !== 'template') throw new UserError('Це не шаблон')
        const tags = this.m.repo.tags.forMany('checklist', [template.id]).get(template.id) ?? []
        const run = this.m.db.tx(() => {
          const created = repo.insert(
            {
              title: data.title,
              description: template.description,
              kind: 'run',
              templateId: template.id,
              projectId: data.projectId
            },
            tags.map((t) => t.id)
          )
          for (const item of this.items(template.id)) {
            this.db
              .insert(checklistItems)
              .values({
                ...item,
                id: newId(),
                checklistId: created.id,
                done: false,
                doneAt: null,
                undoneAt: null
              })
              .run()
          }
          return created
        })
        // A project in the trash gets no link (links.create refuses one): the run itself is already made.
        if (data.projectId && this.m.registry.findRow({ type: 'project', id: data.projectId })) {
          this.m.links.create({
            fromType: 'checklist',
            fromId: run.id,
            toType: 'project',
            toId: data.projectId
          })
        }
        this.reindex(run.id)
        return this.one(run.id)
      },
      reset: async (id) => {
        this.db
          .update(checklistItems)
          .set({ done: false, doneAt: null, undoneAt: now() })
          .where(eq(checklistItems.checklistId, idArg.parse(id)))
          .run()
        repo.touch(id)
      },
      importTemplate: async (json) => {
        // Tag ids as any create takes them (the JSON import turns tag names into them first).
        const data = checklistImportSchema.extend(withTagIds).parse(json)
        const created = this.m.db.tx(() => {
          const c = repo.insert(
            {
              title: data.title,
              description: data.description,
              kind: 'template',
              templateId: null,
              projectId: null
            },
            data.tagIds
          )
          let position = 1
          for (const section of data.sections) {
            for (const raw of section.items) {
              const it = typeof raw === 'string' ? { text: raw, hint: '' } : raw
              this.db
                .insert(checklistItems)
                .values({
                  id: newId(),
                  checklistId: c.id,
                  text: it.text,
                  hint: it.hint,
                  section: section.title,
                  done: false,
                  doneAt: null,
                  position: position++
                })
                .run()
            }
          }
          return c
        })
        this.reindex(created.id)
        return this.one(created.id)
      },
      addItem: async (input) => {
        const data = checklistItemInputSchema.parse(input)
        repo.rowOrThrow(data.checklistId)
        const item = {
          ...data,
          id: newId(),
          done: false,
          doneAt: null,
          position: nextPosition(
            this.m.db,
            checklistItems.position,
            eq(checklistItems.checklistId, data.checklistId)
          )
        }
        this.db.insert(checklistItems).values(item).run()
        this.reindex(data.checklistId)
        return item
      },
      updateItem: async (args) => {
        const { id, patch } = updateArgs(checklistItemPatchSchema).parse(args)
        const values = {
          ...patch,
          // An untick keeps its time: a tick from the phone made before it loses (phone/inbox/apply-checklists.ts).
          ...(patch.done === true ? { doneAt: now() } : {}),
          ...(patch.done === false ? { doneAt: null, undoneAt: now() } : {})
        }
        const item = this.db
          .update(checklistItems)
          .set(values)
          .where(eq(checklistItems.id, id))
          .returning()
          .get()
        if (!item) throw new NotFoundError('Пункт', id)
        if (patch.text !== undefined) this.reindex(item.checklistId)
        else repo.touch(item.checklistId)
        return item
      },
      removeItem: async (id) => {
        const item = this.db
          .select()
          .from(checklistItems)
          .where(eq(checklistItems.id, idArg.parse(id)))
          .get()
        if (!item) return
        this.db.delete(checklistItems).where(eq(checklistItems.id, item.id)).run()
        this.reindex(item.checklistId)
      },
      reorderItems: async (args) => {
        const { checklistId, ids } = z.object({ checklistId: idArg, ids: orderedIds }).parse(args)
        reorder(
          this.m.db,
          checklistItems,
          checklistItems.id,
          ids,
          eq(checklistItems.checklistId, checklistId)
        )
      }
    }
  }
}
