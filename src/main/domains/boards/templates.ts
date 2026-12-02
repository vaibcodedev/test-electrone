import { eq } from 'drizzle-orm'
import type { BoardsApi, CardsApi } from '@shared/api'
import {
  CARD_TEMPLATES_MAX,
  TEMPLATE_CHECKS_MAX,
  cardCheckInputSchema,
  cardFromTemplateSchema,
  cardTemplateInputSchema,
  parseCardTemplates,
  saveCardTemplateSchema,
  type Card,
  type CardTemplate
} from '@shared/domain/boards'
import { z } from 'zod'
import { fieldMax } from '@shared/domain/limits'
import { cardChecklist, cards } from '../../db/schema'
import { newId, NotFoundError, UserError } from '../../core/util'
import { idArg } from '../context'
import { BoardsCards } from './cards'

const TITLE_MAX = fieldMax(cardTemplateInputSchema.shape.title)
const DESCRIPTION_MAX = fieldMax(cardTemplateInputSchema.shape.description)
const CHECK_MAX = fieldMax(cardCheckInputSchema.shape.text)

/**
 * Card templates of a board («Нова картка з шаблону»): a JSON list on the board row, so the board's export,
 * backup, trash and «Скасувати» carry it without a table of its own.
 */
export abstract class BoardsTemplates extends BoardsCards {
  templates(boardId: string): CardTemplate[] {
    return parseCardTemplates(this.boardRepo.rowOrThrow(boardId).cardTemplates)
  }

  private writeTemplates(boardId: string, list: CardTemplate[]): void {
    this.boardRepo.patch(boardId, { cardTemplates: list })
  }

  saveTemplate(args: z.input<typeof saveCardTemplateSchema>): CardTemplate {
    const { boardId, id, input } = saveCardTemplateSchema.parse(args)
    return this.m.db.tx(() => {
      const list = this.templates(boardId)
      if (id) {
        const i = list.findIndex((t) => t.id === id)
        if (i < 0) throw new NotFoundError('Шаблон', id)
        list[i] = { ...input, id }
        this.writeTemplates(boardId, list)
        return list[i]
      }
      if (list.length >= CARD_TEMPLATES_MAX) {
        throw new UserError(
          `На дошці вже ${CARD_TEMPLATES_MAX} шаблонів — видаліть зайві, щоб додати новий`
        )
      }
      const template = { ...input, id: newId() }
      this.writeTemplates(boardId, [...list, template])
      return template
    })
  }

  removeTemplate(args: { boardId: string; id: string }): void {
    const { boardId, id } = z.object({ boardId: idArg, id: idArg }).parse(args)
    this.m.db.tx(() => {
      const list = this.templates(boardId)
      if (!list.some((t) => t.id === id)) throw new NotFoundError('Шаблон', id)
      this.writeTemplates(
        boardId,
        list.filter((t) => t.id !== id)
      )
    })
  }

  /** «Зберегти як шаблон»: the card's title, description, priority, sub-tasks (unticked) and tags. */
  templateFromCard(cardId: string): CardTemplate {
    const [card] = this.cardsWhere(eq(cards.id, idArg.parse(cardId)))
    if (!card) throw new NotFoundError('Картка', cardId)
    // A text stored before a limit was lowered is clipped here rather than refused: the card stays as it is.
    return this.saveTemplate({
      boardId: card.boardId,
      input: {
        title: card.title.slice(0, TITLE_MAX),
        description: card.description.slice(0, DESCRIPTION_MAX),
        priority: card.priority,
        checklist: this.checklist(card.id)
          .slice(0, TEMPLATE_CHECKS_MAX)
          .map((c) => c.text.slice(0, CHECK_MAX)),
        tagIds: card.tags.map((t) => t.id)
      }
    })
  }

  /** A new card at the end of the column, filled in from the board's template. Deleted tags are skipped. */
  cardFromTemplate(args: z.input<typeof cardFromTemplateSchema>): Card {
    const { columnId, templateId } = cardFromTemplateSchema.parse(args)
    return this.m.db.tx(() => {
      const boardId = this.boardIdOfColumn(columnId)
      const template = this.templates(boardId).find((t) => t.id === templateId)
      if (!template) throw new UserError('Цього шаблону вже немає — оберіть інший')
      const card = this.createCard({
        boardId,
        columnId,
        title: template.title,
        description: template.description,
        priority: template.priority,
        tagIds: template.tagIds
      })
      template.checklist.forEach((text, i) => {
        this.db
          .insert(cardChecklist)
          .values({ id: newId(), cardId: card.id, text, done: false, position: (i + 1) * 1024 })
          .run()
      })
      return this.cardsWhere(eq(cards.id, card.id))[0] ?? card
    })
  }

  templatesApi(): Pick<BoardsApi, 'saveTemplate' | 'removeTemplate' | 'templateFromCard'> {
    return {
      saveTemplate: async (args) => this.saveTemplate(args),
      removeTemplate: async (args) => this.removeTemplate(args),
      templateFromCard: async (cardId) => this.templateFromCard(cardId)
    }
  }

  cardTemplatesApi(): Pick<CardsApi, 'fromTemplate'> {
    return { fromTemplate: async (args) => this.cardFromTemplate(args) }
  }
}
