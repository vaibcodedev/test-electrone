/** DEFS: one entry per action — its card facts and how «Застосувати» runs it. */

import type { AiActionType } from '@shared/domain/ai-actions'
import { CLAUDE_KIND_LABEL } from '@shared/domain/claude'
import {
  builtinSituationOf,
  PURPOSE_LABEL,
  situationLabel,
  withPurpose
} from '@shared/domain/freelance'
import { fmtWhen } from '@shared/dates'
import { UserError } from '../../core/util'
import {
  BAD_DATE,
  DONE_COLUMN,
  NO_BOARD,
  applyEdit,
  cardPlace,
  created,
  editTarget,
  eventInput,
  fact,
  type ActionDef
} from './actions-kit'

export const DEFS: { [K in AiActionType]: ActionDef<K> } = {
  create_idea: {
    apply: async (a, { deps }) => {
      const r = await deps.api.ideas.create({ title: a.title, body: a.body })
      return created('idea', r.id, r.title)
    }
  },
  create_note: {
    prepare: (a) => ({ fields: fact('Тека', a.folder) }),
    apply: async (a, { deps }) => {
      const r = await deps.api.notes.create({ title: a.title, body: a.body, folder: a.folder })
      return created('note', r.id, r.title)
    }
  },
  create_snippet: {
    prepare: (a) => ({ fields: fact('Мова', a.language) }),
    apply: async (a, { deps }) => {
      const r = await deps.api.snippets.create({
        title: a.title,
        code: a.code,
        language: a.language,
        description: a.description
      })
      return created('snippet', r.id, r.title)
    }
  },
  create_card: {
    prepare: (a, { deps }) => {
      const place = cardPlace(a, deps.boards)
      return place
        ? {
            fields: [
              ...fact('Дошка', place.board.title),
              ...fact('Колонка', place.column.title),
              ...(place.note ? fact('Увага', place.note) : [])
            ]
          }
        : { problem: NO_BOARD }
    },
    apply: async (a, { deps }) => {
      const place = cardPlace(a, deps.boards)
      if (!place) throw new UserError(NO_BOARD)
      const card = await deps.api.cards.create({
        boardId: place.board.id,
        columnId: place.column.id,
        title: a.title,
        description: a.description
      })
      for (const text of a.checks) await deps.api.cards.addCheck({ cardId: card.id, text })
      return created('card', card.id, card.title)
    }
  },
  create_event: {
    prepare: (a) => {
      const input = eventInput(a)
      return input
        ? { fields: fact('Коли', fmtWhen(input.startAt, !!input.allDay)) }
        : { problem: BAD_DATE }
    },
    apply: async (a, { deps }) => {
      const input = eventInput(a)
      if (!input) throw new UserError(BAD_DATE)
      const r = await deps.api.events.create(input)
      return created('event', r.id, r.title)
    }
  },
  create_checklist: {
    apply: async (a, { deps }) => {
      // The import the «Чек-листи» page uses: one template with its sections and items, in one transaction.
      const r = await deps.api.checklists.importTemplate({
        title: a.title,
        description: a.description,
        sections: a.sections
      })
      return created('checklist', r.id, r.title)
    }
  },
  create_bookmark: {
    apply: async (a, { deps }) => {
      const r = await deps.api.bookmarks.create({
        title: a.title,
        url: a.url,
        notes: a.notes,
        kind: a.kind
      })
      return created('bookmark', r.id, r.title)
    }
  },
  create_word: {
    apply: async (a, { deps }) => {
      const r = await deps.api.english.create({
        term: a.term,
        translation: a.translation,
        kind: a.kind,
        transcription: a.transcription,
        example: a.example,
        exampleTranslation: a.exampleTranslation,
        notes: a.notes
      })
      return created('word', r.id, r.term)
    }
  },
  create_claude: {
    prepare: (a) => ({ fields: fact('Вид', CLAUDE_KIND_LABEL[a.kind]) }),
    apply: async (a, { deps }) => {
      const r = await deps.api.claude.create({
        kind: a.kind,
        title: a.title,
        summary: a.summary,
        content: a.content
      })
      return created('claude', r.id, r.title)
    }
  },
  create_problem: {
    prepare: (a) => ({ fields: fact('Де', a.context) }),
    apply: async (a, { deps }) => {
      const r = await deps.api.problems.create({
        title: a.title,
        errorText: a.errorText,
        cause: a.cause,
        solution: a.solution,
        context: a.context
      })
      return created('problem', r.id, r.title)
    }
  },
  create_library: {
    apply: async (a, { deps }) => {
      const r = await deps.api.libraries.create({
        name: a.name,
        purpose: a.purpose,
        notes: a.notes,
        npmUrl: a.npmUrl,
        githubUrl: a.githubUrl,
        docsUrl: a.docsUrl,
        installCmd: a.installCmd,
        status: a.status
      })
      return created('library', r.id, r.name)
    }
  },
  create_question: {
    prepare: (a) => ({ fields: fact('Тема', a.topic) }),
    apply: async (a, { deps }) => {
      const r = await deps.api.jobs.createQuestion({
        question: a.question,
        answer: a.answer,
        topic: a.topic,
        category: a.category,
        lang: a.lang,
        difficulty: a.difficulty
      })
      return created('question', r.id, r.question)
    }
  },
  create_template: {
    prepare: (a) => {
      const { purpose } = withPurpose({
        situation: builtinSituationOf(a.situation) ?? a.situation,
        purpose: a.purpose
      })
      return {
        fields: [
          ...fact('Ситуація', situationLabel(a.situation)),
          ...fact('Для чого', PURPOSE_LABEL[purpose])
        ]
      }
    },
    apply: async (a, { deps }) => {
      const r = await deps.api.templates.create({
        title: a.title,
        situation: a.situation,
        purpose: a.purpose,
        trigger: a.trigger,
        body: a.body,
        note: a.note
      })
      return created('template', r.id, r.title)
    }
  },
  create_redflag: {
    apply: async (a, { deps }) => {
      const r = await deps.api.redflags.create({
        title: a.title,
        signs: a.signs,
        action: a.action,
        severity: a.severity
      })
      return created('redflag', r.id, r.title)
    }
  },
  create_case: {
    prepare: (a) => ({ fields: [...fact('Клієнт', a.client), ...fact('Стек', a.stack)] }),
    apply: async (a, { deps }) => {
      const r = await deps.api.cases.create({
        title: a.title,
        niche: a.niche,
        client: a.client,
        problem: a.problem,
        whatDone: a.whatDone,
        result: a.result,
        stack: a.stack,
        url: a.url,
        textEn: a.textEn
      })
      return created('case', r.id, r.title)
    }
  },
  create_component: {
    prepare: (a) => ({ fields: fact('Мова', a.language) }),
    apply: async (a, { deps }) => {
      const r = await deps.api.components.create({
        title: a.title,
        description: a.description,
        code: a.code,
        language: a.language
      })
      return created('component', r.id, r.title)
    }
  },
  create_board: {
    apply: async (a, { deps }) => {
      const board = await deps.api.boards.create({ title: a.title, description: a.description })
      if (a.columns.length) {
        // A new board comes with the four default columns: rename them in place, add or remove the rest.
        const details = await deps.api.boards.details(board.id)
        const existing = details?.columns ?? []
        for (const [i, title] of a.columns.entries()) {
          const isDone =
            i === a.columns.length - 1 && (a.columns.length > 1 || DONE_COLUMN.test(title))
          const col = existing[i]
          if (col) await deps.api.boards.updateColumn({ id: col.id, patch: { title, isDone } })
          else await deps.api.boards.addColumn({ boardId: board.id, input: { title, isDone } })
        }
        for (const col of existing.slice(a.columns.length))
          await deps.api.boards.removeColumn({ id: col.id, moveCardsTo: null })
      }
      return created('board', board.id, board.title)
    }
  },
  append_text: {
    prepare: (_a, ctx) => {
      const t = editTarget(ctx, true)
      return 'problem' in t ? { problem: t.problem } : {}
    },
    apply: (a, ctx) => applyEdit(ctx, true, (ref) => ctx.deps.records.appendText(ref, a.text))
  },
  add_tags: {
    prepare: (_a, ctx) => {
      const t = editTarget(ctx, false)
      return 'problem' in t ? { problem: t.problem } : {}
    },
    apply: (a, ctx) => applyEdit(ctx, false, (ref) => ctx.deps.records.addTags(ref, a.tags))
  }
}
