import { and, asc, count, eq, inArray, isNull } from 'drizzle-orm'
import { z } from 'zod'
import type { MoodboardsApi } from '@shared/api'
import {
  moodboardInputSchema,
  moodboardListQuerySchema,
  moodboardPatchSchema,
  type Moodboard,
  type MoodboardInput,
  type MoodboardPatch
} from '@shared/domain/designs'
import { designs, moodboardItems, moodboards } from '../../db/schema'
import { NotFoundError } from '../../core/util'
import { nextPosition, reorder } from '../../core/ordering'
import { idArg, orderedIds, splitTags, updateArgs } from '../context'
import { MediaDesigns } from './designs'

export class MediaModule extends MediaDesigns {
  moodboardsApi(): MoodboardsApi {
    const repo = this.moodboardRepo
    const one = (id: string): Moodboard => {
      const found = this.moodboardSummaries({ ids: [id] })[0]
      if (!found) throw new NotFoundError('Добірка', id)
      return found
    }
    return {
      list: async (query) => this.moodboardSummaries(moodboardListQuerySchema.parse(query ?? {})),
      count: async () =>
        this.db.select({ n: count() }).from(moodboards).where(isNull(moodboards.deletedAt)).get()
          ?.n ?? 0,
      get: async (id) => this.moodboardSummaries({ ids: [idArg.parse(id)] })[0] ?? null,
      create: async (input: MoodboardInput) => {
        const [data, tagIds] = splitTags(moodboardInputSchema.parse(input))
        return one(repo.insert(data, tagIds).id)
      },
      update: async (args: { id: string; patch: MoodboardPatch }) => {
        const { id, patch } = updateArgs(moodboardPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch)
        repo.patch(id, data, tagIds)
        return one(id)
      },
      remove: async (id) => repo.softDelete(idArg.parse(id)),
      details: async (id) => {
        const board = this.moodboardSummaries({ ids: [idArg.parse(id)] })[0]
        if (!board) return null
        const rows = this.db
          .select({ id: moodboardItems.designId })
          .from(moodboardItems)
          .where(eq(moodboardItems.moodboardId, board.id))
          .orderBy(asc(moodboardItems.position))
          .all()
        const list = this.designRepo.listWhere([
          inArray(
            designs.id,
            rows.map((r) => r.id)
          )
        ])
        const byId = new Map(list.map((d) => [d.id, d]))
        return { ...board, designs: rows.flatMap((r) => byId.get(r.id) ?? []) }
      },
      addDesigns: async (args) => {
        const { moodboardId, designIds } = z
          .object({ moodboardId: idArg, designIds: orderedIds })
          .parse(args)
        repo.rowOrThrow(moodboardId)
        let pos = nextPosition(
          this.m.db,
          moodboardItems.position,
          eq(moodboardItems.moodboardId, moodboardId)
        )
        this.m.db.tx(() => {
          for (const designId of designIds) {
            this.db
              .insert(moodboardItems)
              .values({ moodboardId, designId, position: pos++ })
              .onConflictDoNothing()
              .run()
          }
        })
        repo.touch(moodboardId)
      },
      removeDesign: async (args) => {
        const { moodboardId, designId } = z
          .object({ moodboardId: idArg, designId: idArg })
          .parse(args)
        this.db
          .delete(moodboardItems)
          .where(
            and(eq(moodboardItems.moodboardId, moodboardId), eq(moodboardItems.designId, designId))
          )
          .run()
        repo.touch(moodboardId)
      },
      reorder: async (args) => {
        const { moodboardId, designIds } = z
          .object({ moodboardId: idArg, designIds: orderedIds })
          .parse(args)
        reorder(
          this.m.db,
          moodboardItems,
          moodboardItems.designId,
          designIds,
          eq(moodboardItems.moodboardId, moodboardId),
          // Designs in the trash are not on screen: they keep their place after the visible ones.
          { restAfter: true }
        )
      }
    }
  }
}
