import { chipCountsQuerySchema, pageSchema, type ChipCountsQuery } from '@shared/domain/common'
import { fieldMax, MAX } from '@shared/domain/limits'
import { boardInputSchema, cardInputSchema, type Board, type Card } from '@shared/domain/boards'
import type { z } from 'zod'
import { and, asc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import type { IdeasApi } from '@shared/api'
import {
  IDEA_STATUS_LABEL,
  ideaInputSchema,
  ideaListQuerySchema,
  ideaPatchSchema,
  type Idea,
  type IdeaStatus
} from '@shared/domain/ideas'
import { boardColumns, boards, ideas } from '../db/schema'
import { SoftRepository } from '../core/soft-repository'
import type { EntityDescriptor } from '../core/registry'
import { idsOwnedBy, impactParts, type ImpactPart } from '../core/delete-impact'
import type { Orm } from '../db/client'
import { UserError } from '../core/util'
import { idArg, splitTags, updateArgs, type ModuleContext } from './context'

type IdeaRow = typeof ideas.$inferSelect

/** What «Перетворити на дошку» needs from boards (the composition root hands the boards module). */
export interface IdeaBoards {
  readonly boardRepo: Pick<SoftRepository<typeof boards.$inferSelect, Board>, 'row'>
  createBoard(input: z.input<typeof boardInputSchema>, extra?: { ideaId?: string }): Board
  createCard(input: z.input<typeof cardInputSchema>): Card
}

const BOARD_DESCRIPTION_MAX = fieldMax(boardInputSchema.shape.description)
// An idea written before the limits were tightened may be longer than a card takes: the card gets the start.
const CARD_DESCRIPTION_MAX = fieldMax(cardInputSchema.shape.description)

/** A board made of the idea stays, without it. */
function ideaImpact(orm: Orm, ids: string[]): ImpactPart[] {
  return impactParts({
    kind: 'board',
    ids: idsOwnedBy(orm, boards, boards.ideaId, ids, isNull(boards.deletedAt)),
    detach: true
  })
}

export class IdeasModule {
  readonly repo: SoftRepository<IdeaRow, Idea>
  readonly descriptor: EntityDescriptor

  constructor(
    private readonly m: ModuleContext,
    private readonly boards: IdeaBoards
  ) {
    this.descriptor = {
      type: 'idea',
      table: ideas,
      searchDoc: (r) => ({ title: r.title, body: r.body }),
      summary: (r) => ({ title: r.title, subtitle: IDEA_STATUS_LABEL[r.status as IdeaStatus] }),
      textField: { column: 'body', max: fieldMax(ideaInputSchema.shape.body) },
      // «Перетворити на дошку» made a board of it: the board stays, without the idea.
      deleteImpact: (ids) => ideaImpact(m.db.orm, ids)
    }
    this.repo = new SoftRepository<IdeaRow, Idea>(m.repo, this.descriptor, (r, tags) => ({
      ...r,
      status: r.status as IdeaStatus,
      tags
    }))
  }

  api(): IdeasApi {
    // Search and tag shared by the list and its chip counters: the chips count what the list shows.
    const filters = (q: ChipCountsQuery): (SQL | undefined)[] => [
      this.repo.hasTag(q.tagId),
      this.repo.onlyFavorites(q.favorite),
      this.repo.matches(q.search, [ideas.title, ideas.body])
    ]
    return {
      counts: async (query) =>
        this.repo.countBy(ideas.status, filters(chipCountsQuerySchema.parse(query ?? {}))),
      list: async (query) => {
        const q = ideaListQuerySchema.parse(query ?? {})
        const page = pageSchema.parse(query ?? {})
        return this.repo.listFavoritesFirst(
          [q.status ? eq(ideas.status, q.status) : undefined, ...filters(q)],
          [sql`${ideas.impact} DESC`, sql`${ideas.updatedAt} DESC`],
          page.limit,
          page.offset
        )
      },
      get: async (id) => this.repo.get(idArg.parse(id)),
      create: async (input) => {
        const [data, tagIds] = splitTags(ideaInputSchema.parse(input))
        return this.repo.insert({ ...data, boardId: null }, tagIds)
      },
      update: async (args) => {
        const { id, patch } = updateArgs(ideaPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch)
        return this.repo.patch(id, data, tagIds)
      },
      remove: async (id) => this.repo.softDelete(idArg.parse(id)),
      convertToBoard: async (id) => {
        const idea = this.repo.getOrThrow(idArg.parse(id))
        // A board in the trash is still the idea's: a second one would leave two once it is restored.
        const own = idea.boardId ? this.boards.boardRepo.row(idea.boardId, true) : undefined
        if (own?.deletedAt != null)
          throw new UserError('Дошка цієї ідеї в кошику — відновіть її там, щоб продовжити')
        if (own) throw new UserError('У цієї ідеї вже є дошка')
        return this.m.db.tx(() => {
          const board = this.boards.createBoard(
            {
              title: idea.title,
              // A board description holds less than an idea body: the full text stays in the «Розібрати ідею» card.
              description: idea.body.slice(0, BOARD_DESCRIPTION_MAX),
              tagIds: idea.tags.map((t) => t.id)
            },
            { ideaId: idea.id }
          )
          const firstColumn = this.m.db.orm
            .select()
            .from(boardColumns)
            .where(and(eq(boardColumns.boardId, board.id)))
            .orderBy(asc(boardColumns.position))
            .get()
          if (firstColumn) {
            this.boards.createCard({
              boardId: board.id,
              columnId: firstColumn.id,
              title: `Розібрати ідею: ${idea.title}`.slice(0, MAX.title),
              description: idea.body.slice(0, CARD_DESCRIPTION_MAX)
            })
          }
          this.repo.patch(idea.id, { boardId: board.id, status: 'in_progress' })
          this.m.links.create({
            fromType: 'idea',
            fromId: idea.id,
            toType: 'board',
            toId: board.id
          })
          return board
        })
      }
    }
  }
}
