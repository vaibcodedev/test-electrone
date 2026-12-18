import { and, asc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import type { ComponentsApi } from '@shared/api'
import {
  componentInputSchema,
  componentListQuerySchema,
  componentPatchSchema,
  type ComponentInput,
  type ComponentLanguage,
  type ComponentListQuery,
  type ComponentPatch,
  type PreviewBackground,
  type UiComponent
} from '@shared/domain/components'
import {
  fileSourceSchema,
  type Design,
  type DesignCountsQuery,
  type DesignKind,
  type Moodboard
} from '@shared/domain/designs'
import { designs, moodboardItems, moodboards, uiComponents } from '../../db/schema'
import type { Orm } from '../../db/client'
import { SoftRepository } from '../../core/soft-repository'
import type { EntityDescriptor } from '../../core/registry'
import { idArg, type ModuleContext } from '../context'
import { createCrudApi } from '../crud'
import { hostOf } from '@shared/url'
import { designTitleOf } from '@shared/design-title'
import {
  DESIGN_KIND_LABEL,
  colorDistance,
  type ComponentRow,
  type DesignRow,
  type MoodboardRow
} from './model'

/** Entities of the gallery, components and the colour search. */
export abstract class MediaComponents {
  readonly descriptors: EntityDescriptor[]
  readonly componentRepo: SoftRepository<ComponentRow, UiComponent>
  readonly designRepo: SoftRepository<DesignRow, Design>
  readonly moodboardRepo: SoftRepository<
    MoodboardRow,
    Omit<Moodboard, 'itemCount' | 'previewPaths' | 'favorite'>
  >

  /**
   * Designs imported before their file size was stored get it from the disk once, at start: a cheap stat per
   * row, only for rows without it, so later starts do nothing. A missing file stays null (the tile omits it).
   */
  backfillImageBytes(): number {
    const rows = this.db
      .select({ id: designs.id, imagePath: designs.imagePath })
      .from(designs)
      .where(and(isNull(designs.imageBytes), sql`${designs.imagePath} IS NOT NULL`))
      .all()
    let filled = 0
    for (const r of rows) {
      const bytes = this.m.files.sizeOf(r.imagePath)
      if (bytes === null) continue
      this.db.update(designs).set({ imageBytes: bytes }).where(eq(designs.id, r.id)).run()
      filled++
    }
    return filled
  }

  constructor(protected readonly m: ModuleContext) {
    const component: EntityDescriptor = {
      type: 'component',
      table: uiComponents,
      searchDoc: (r) => ({ title: r.title, body: `${r.description}\n${r.code}` }),
      summary: (r) => ({ title: r.title, subtitle: r.language.toUpperCase() }),
      // Created from a typed title now (saveModel 'auto'); empty «Новий компонент» of older versions go once.
      oldDrafts: {
        titleField: 'title',
        titles: ['Новий компонент', 'Новый компонент'],
        contentFields: ['description', 'sourceUrl', 'coverPath', 'code']
      },
      onPurge: (r) => m.files.remove(r.coverPath),
      fileFields: { coverPath: [] }
    }
    const design: EntityDescriptor = {
      type: 'design',
      table: designs,
      searchDoc: (r) => ({
        title: r.title || hostOf(r.sourceUrl) || 'Дизайн',
        body: `${r.notes}\n${r.sourceUrl}\n${DESIGN_KIND_LABEL[r.kind as DesignKind]}`
      }),
      // The same name as the gallery tile: own title, the site, or «Знімок 24 листопада о 19:22».
      summary: (r) => ({
        title: designTitleOf(r as DesignRow),
        subtitle: DESIGN_KIND_LABEL[r.kind as DesignKind]
      }),
      onPurge: (r) => m.files.remove(r.imagePath),
      fileFields: { imagePath: ['imageWidth', 'imageHeight', 'imageBytes', 'colors'] }
    }
    const moodboard: EntityDescriptor = {
      type: 'moodboard',
      table: moodboards,
      oldDrafts: {
        titleField: 'title',
        titles: ['Нова добірка', 'Новая подборка'],
        contentFields: ['description'],
        // A board with designs in it is not empty, whatever its name.
        hasChildren: (id) =>
          !!this.db
            .select({ id: moodboardItems.designId })
            .from(moodboardItems)
            .where(eq(moodboardItems.moodboardId, id))
            .get()
      },
      searchDoc: (r) => ({ title: r.title, body: r.description }),
      summary: (r) => ({
        title: r.title,
        subtitle: r.description ? r.description.slice(0, 80) : undefined
      }),
      exportBody: (r) => this.moodboardExportBody(r.id)
    }
    this.descriptors = [component, design, moodboard]
    this.componentRepo = new SoftRepository(m.repo, component, (r, tags) => ({
      ...r,
      language: r.language as ComponentLanguage,
      previewBg: r.previewBg as PreviewBackground,
      tags
    }))
    this.designRepo = new SoftRepository(m.repo, design, (r, tags) => ({
      ...r,
      kind: r.kind as DesignKind,
      tags
    }))
    this.moodboardRepo = new SoftRepository(m.repo, moodboard, (r, tags) => ({ ...r, tags }))
  }

  protected get db(): Orm {
    return this.m.db.orm
  }

  /** Markdown export of a collection: its live designs in order, each with its site when it has one. */
  private moodboardExportBody(id: string): string[] {
    const rows = this.db
      .select({ design: designs })
      .from(moodboardItems)
      .innerJoin(designs, eq(designs.id, moodboardItems.designId))
      .where(and(eq(moodboardItems.moodboardId, id), isNull(designs.deletedAt)))
      .orderBy(asc(moodboardItems.position))
      .all()
    if (!rows.length) return []
    const line = (d: DesignRow): string =>
      `- ${designTitleOf(d)}${d.sourceUrl ? ` — ${d.sourceUrl}` : ''}`
    return ['## Дизайни', '', ...rows.map((r) => line(r.design)), '']
  }

  /* ───────── components ───────── */

  componentsApi(): ComponentsApi {
    const repo = this.componentRepo
    return {
      ...createCrudApi<
        ComponentRow,
        UiComponent,
        ComponentInput,
        ComponentPatch,
        ComponentListQuery
      >({
        repo,
        input: componentInputSchema,
        patch: componentPatchSchema,
        query: componentListQuerySchema,
        where: (q) => [
          repo.hasTag(q.tagId),
          repo.onlyFavorites(q.favorite),
          repo.matches(q.search, [uiComponents.title, uiComponents.description, uiComponents.code])
        ]
      }),
      setCover: async (args) => {
        const { id, source } = z.object({ id: idArg, source: fileSourceSchema }).parse(args)
        const current = repo.rowOrThrow(id)
        const stored = await this.m.files.import(source, { imagesOnly: true })
        const updated = repo.patch(id, { coverPath: stored.path })
        this.m.files.remove(current.coverPath)
        return updated
      },
      removeCover: async (id) => {
        const current = repo.rowOrThrow(idArg.parse(id))
        const updated = repo.patch(current.id, { coverPath: null })
        this.m.files.remove(current.coverPath)
        return updated
      }
    }
  }

  /* ───────── designs ───────── */

  /** Connections that already have vault_color_near (the connection is replaced on backup restore). */
  private readonly colorFnOn = new WeakSet<object>()

  /** SQL function: 1 when any colour in the JSON array is within ~90 of the target (same colour family). */
  private ensureColorFn(): void {
    const db = this.m.db.sqlite
    if (this.colorFnOn.has(db)) return
    db.function('vault_color_near', { deterministic: true }, (json: unknown, target: unknown) => {
      if (typeof json !== 'string' || typeof target !== 'string') return 0
      try {
        const colors = JSON.parse(json) as unknown
        return Array.isArray(colors) &&
          colors.some((c) => typeof c === 'string' && colorDistance(c, target) < 90)
          ? 1
          : 0
      } catch {
        return 0
      }
    })
    this.colorFnOn.add(db)
  }

  /** Every design list filter except the kind: shared by `list` and the kind chip `counts`. */
  protected designFilters(q: DesignCountsQuery): (SQL | undefined)[] {
    const repo = this.designRepo
    const inBoard = q.moodboardId
      ? inArray(
          designs.id,
          this.db
            .select({ id: moodboardItems.designId })
            .from(moodboardItems)
            .where(eq(moodboardItems.moodboardId, q.moodboardId))
        )
      : undefined
    // Colour match runs in SQL (registered function), so LIMIT/OFFSET page correctly.
    if (q.color) this.ensureColorFn()
    return [
      inBoard,
      repo.hasTag(q.tagId),
      repo.onlyFavorites(q.favorite),
      repo.matches(q.search, [designs.title, designs.notes, designs.sourceUrl]),
      q.color ? sql`vault_color_near(${designs.colors}, ${q.color}) = 1` : undefined
    ]
  }
}
