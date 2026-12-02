import { pageSchema } from '@shared/domain/common'
import { and, asc, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import type { DesignsApi } from '@shared/api'
import {
  designColorsSchema,
  designCountsQuerySchema,
  designInputSchema,
  designListQuerySchema,
  designPatchSchema,
  fileSourceSchema,
  type Moodboard,
  type MoodboardListQuery
} from '@shared/domain/designs'
import { designs, moodboardItems, moodboards, pins } from '../../db/schema'
import { idArg, splitTags, updateArgs } from '../context'
import { MediaComponents } from './components'

/** Designs and the moodboard summaries. */
export abstract class MediaDesigns extends MediaComponents {
  designsApi(): DesignsApi {
    const repo = this.designRepo
    return {
      list: async (query) => {
        const q = designListQuerySchema.parse(query ?? {})
        const page = pageSchema.parse(query ?? {})
        return repo.listFavoritesFirst(
          [q.kind ? eq(designs.kind, q.kind) : undefined, ...this.designFilters(q)],
          undefined,
          page.limit,
          page.offset
        )
      },
      counts: async (query) =>
        repo.countBy(designs.kind, this.designFilters(designCountsQuerySchema.parse(query ?? {}))),
      get: async (id) => repo.get(idArg.parse(id)),
      create: async (input) => {
        const [data, tagIds] = splitTags(designInputSchema.parse(input))
        return repo.insert(
          { ...data, imagePath: null, imageWidth: null, imageHeight: null, imageBytes: null },
          tagIds
        )
      },
      update: async (args) => {
        const { id, patch } = updateArgs(designPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch)
        return repo.patch(id, data, tagIds)
      },
      remove: async (id) => repo.softDelete(idArg.parse(id)),
      // Colours are not searchable: no reindex; no updatedAt, the record wasn't edited by the user.
      setColors: async (args) => {
        const { id, colors } = designColorsSchema.parse(args)
        repo.rowOrThrow(id)
        this.db.update(designs).set({ colors }).where(eq(designs.id, id)).run()
      },
      importImage: async (args) => {
        const { source, input } = z
          .object({ source: fileSourceSchema, input: designInputSchema.optional() })
          .parse(args)
        const stored = await this.m.files.import(source, { imagesOnly: true })
        const [data, tagIds] = splitTags(input ?? designInputSchema.parse({}))
        const title =
          data.title || stored.originalName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
        return repo.insert(
          {
            ...data,
            title: title === 'clipboard' ? '' : title,
            imagePath: stored.path,
            imageWidth: stored.width,
            imageHeight: stored.height,
            imageBytes: stored.size
          },
          tagIds
        )
      },
      replaceImage: async (args) => {
        const { id, source } = z.object({ id: idArg, source: fileSourceSchema }).parse(args)
        const current = repo.rowOrThrow(id)
        const stored = await this.m.files.import(source, { imagesOnly: true })
        const updated = repo.patch(id, {
          imagePath: stored.path,
          imageWidth: stored.width,
          imageHeight: stored.height,
          imageBytes: stored.size,
          colors: []
        })
        this.m.files.remove(current.imagePath)
        return updated
      },
      palette: async () => {
        const rows = this.db
          .select({ colors: designs.colors })
          .from(designs)
          .where(isNull(designs.deletedAt))
          .all()
        const counts = new Map<string, number>()
        for (const r of rows)
          for (const c of r.colors)
            counts.set(c.toLowerCase(), (counts.get(c.toLowerCase()) ?? 0) + 1)
        return [...counts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 40)
          .map(([c]) => c)
      }
    }
  }

  /* ───────── moodboards ───────── */

  /** Search over the moodboard title and description (case-insensitive, Cyrillic too: ulower). */
  private moodboardWhere(search?: string): SQL | undefined {
    return this.moodboardRepo.matches(search, [moodboards.title, moodboards.description])
  }

  /**
   * Moodboards with their cover and counts. Order: favourites first, then boards holding live designs, then
   * empty ones; each group by last change. «Filled» follows the same rule as `itemCount` (designs in the trash
   * don't count), so a board whose designs all went to the trash sorts with the empty ones.
   */
  protected moodboardSummaries(opts: MoodboardListQuery & { ids?: string[] } = {}): Moodboard[] {
    const filled = sql`exists (select 1 from ${moodboardItems} inner join ${designs} on ${designs.id} = ${moodboardItems.designId} where ${moodboardItems.moodboardId} = ${moodboards.id} and ${designs.deletedAt} is null)`
    const list = this.moodboardRepo.listWhere(
      [opts.ids ? inArray(moodboards.id, opts.ids) : undefined, this.moodboardWhere(opts.search)],
      [this.moodboardRepo.favoritesFirst(), desc(filled), desc(moodboards.updatedAt)],
      opts.limit,
      opts.offset
    )
    if (!list.length) return []
    const ids = list.map((b) => b.id)
    const favorites = new Set(
      this.db
        .select({ id: pins.entityId })
        .from(pins)
        .where(
          and(
            eq(pins.entityType, 'moodboard'),
            eq(pins.kind, 'favorite'),
            inArray(pins.entityId, ids)
          )
        )
        .all()
        .map((r) => r.id)
    )
    const items = this.db
      .select({ moodboardId: moodboardItems.moodboardId, path: designs.imagePath })
      .from(moodboardItems)
      .innerJoin(designs, eq(designs.id, moodboardItems.designId))
      .where(and(isNull(designs.deletedAt), inArray(moodboardItems.moodboardId, ids)))
      .orderBy(asc(moodboardItems.position))
      .all()
    const holding = opts.designId
      ? new Set(
          this.db
            .select({ id: moodboardItems.moodboardId })
            .from(moodboardItems)
            .where(eq(moodboardItems.designId, opts.designId))
            .all()
            .map((r) => r.id)
        )
      : null
    return list.map((b) => {
      const mine = items.filter((i) => i.moodboardId === b.id)
      return {
        ...b,
        ...(holding ? { contains: holding.has(b.id) } : {}),
        favorite: favorites.has(b.id),
        itemCount: mine.length,
        previewPaths: mine
          .map((i) => i.path)
          .filter((p): p is string => !!p)
          .slice(0, 4)
      }
    })
  }
}
