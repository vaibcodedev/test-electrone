/** Zod schemas of the actions and their meta types. */

import { z } from 'zod'
import type { EntityType } from '../../entity-types'
import { fieldMax, MAX } from '../limits'
import { ideaInputSchema } from '../ideas'
import { noteInputSchema } from '../notes'
import { SNIPPET_LANGUAGES, snippetInputSchema } from '../snippets'
import {
  boardInputSchema,
  cardCheckInputSchema,
  cardInputSchema,
  columnInputSchema
} from '../boards'
import { eventInputSchema } from '../calendar'
import { checklistImportSchema } from '../checklists'
import { bookmarkInputSchema } from '../bookmarks'
import { wordInputSchema } from '../english'
import { claudeInputSchema } from '../claude'
import { problemInputSchema } from '../problems'
import { libraryInputSchema } from '../libraries'
import { questionInputSchema } from '../jobs'
import {
  caseInputSchema,
  redFlagInputSchema,
  TEMPLATE_PURPOSES,
  templateInputSchema,
  templateSituationSchema
} from '../freelance'
import { componentInputSchema } from '../components'
import { tagInputSchema } from '../system'

/** A local day or a local day and time, as the model writes it: 2026-11-26 or 2026-11-26T10:00. */
export const LOCAL_WHEN = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/

const when = z.string().trim().regex(LOCAL_WHEN)

/** «2026-11-26» / «2026-11-26T10:00» as a local time; null for a day that doesn't exist (2026-02-31). */
export function parseLocalWhen(text: string): { at: number; allDay: boolean } | null {
  const m = LOCAL_WHEN.exec(text.trim())
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const h = m[4] === undefined ? 0 : Number(m[4])
  const mi = m[5] === undefined ? 0 : Number(m[5])
  if (y < 1970 || y > 2200 || h > 23 || mi > 59) return null
  const date = new Date(y, mo - 1, d, h, mi, 0, 0)
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null
  return { at: date.getTime(), allDay: m[4] === undefined }
}

/** One «Додати текст» is at most a long text of its own; the record's own limit is checked on top of it. */
export const APPEND_MAX = MAX.article

export const TAGS_MAX = 10

/** Columns of a new board, checks of a new card. */
export const COLUMNS_MAX = 12

export const CHECKS_MAX = 30

const type = <T extends string>(t: T): { type: z.ZodLiteral<T> } => ({ type: z.literal(t) })

const createIdea = ideaInputSchema.pick({ title: true, body: true }).extend(type('create_idea'))

const createNote = noteInputSchema
  .pick({ title: true, body: true, folder: true })
  .extend(type('create_note'))

const createSnippet = snippetInputSchema
  .pick({ title: true, code: true, description: true })
  .extend({
    ...type('create_snippet'),
    // A language the list doesn't know («python») is still a snippet: plain text.
    language: z.enum(SNIPPET_LANGUAGES).catch('text').default('text')
  })

const createCard = cardInputSchema.pick({ title: true, description: true }).extend({
  ...type('create_card'),
  /** Board title (or id); empty — the board used most recently. */
  board: z.string().trim().max(fieldMax(boardInputSchema.shape.title)).default(''),
  /** Column title; empty — the board's first column. */
  column: z.string().trim().max(fieldMax(columnInputSchema.shape.title)).default(''),
  checks: z.array(cardCheckInputSchema.shape.text).max(CHECKS_MAX).default([])
})

const createEvent = eventInputSchema.pick({ title: true, description: true }).extend({
  ...type('create_event'),
  start: when,
  end: when.optional()
})

const createChecklist = checklistImportSchema.extend(type('create_checklist'))

const createBookmark = bookmarkInputSchema.pick({ title: true, url: true, notes: true }).extend({
  ...type('create_bookmark'),
  kind: bookmarkInputSchema.shape.kind.catch('article')
})

const createWord = wordInputSchema
  .pick({
    term: true,
    translation: true,
    transcription: true,
    example: true,
    exampleTranslation: true,
    notes: true
  })
  .extend({ ...type('create_word'), kind: wordInputSchema.shape.kind.catch('word') })

const createClaude = claudeInputSchema.pick({ title: true, summary: true, content: true }).extend({
  ...type('create_claude'),
  kind: claudeInputSchema.shape.kind.catch('note')
})

const createProblem = problemInputSchema
  .pick({ title: true, errorText: true, cause: true, solution: true, context: true })
  .extend(type('create_problem'))

const createLibrary = libraryInputSchema
  .pick({
    name: true,
    purpose: true,
    notes: true,
    npmUrl: true,
    githubUrl: true,
    docsUrl: true,
    installCmd: true
  })
  .extend({ ...type('create_library'), status: libraryInputSchema.shape.status.catch('want') })

const createQuestion = questionInputSchema
  .pick({ question: true, answer: true, topic: true })
  .extend({
    ...type('create_question'),
    category: questionInputSchema.shape.category.catch('technical'),
    lang: questionInputSchema.shape.lang.catch('uk'),
    difficulty: questionInputSchema.shape.difficulty.catch(2)
  })

const createTemplate = templateInputSchema
  .pick({ title: true, trigger: true, body: true, note: true })
  .extend({
    ...type('create_template'),
    // A built-in key, a built-in label or the person's own short text (main maps labels to keys).
    situation: templateSituationSchema.catch('other').default('proposal'),
    purpose: z.enum(TEMPLATE_PURPOSES).optional().catch(undefined)
  })

const createRedflag = redFlagInputSchema
  .pick({ title: true, signs: true, action: true })
  .extend({ ...type('create_redflag'), severity: redFlagInputSchema.shape.severity.catch(2) })

const createCase = caseInputSchema
  .pick({
    title: true,
    niche: true,
    client: true,
    problem: true,
    whatDone: true,
    result: true,
    stack: true,
    url: true,
    textEn: true
  })
  .extend(type('create_case'))

const createComponent = componentInputSchema
  .pick({ title: true, description: true, code: true })
  .extend({
    ...type('create_component'),
    language: componentInputSchema.shape.language.catch('tsx')
  })

const createBoard = boardInputSchema.pick({ title: true, description: true }).extend({
  ...type('create_board'),
  /** Column titles in order; empty — the default four (Беклог … Готово). The last one is «done». */
  columns: z.array(columnInputSchema.shape.title).max(COLUMNS_MAX).default([])
})

const appendText = z.object({
  ...type('append_text'),
  text: z.string().trim().min(1).max(APPEND_MAX)
})

const addTags = z.object({
  ...type('add_tags'),
  tags: z
    .array(z.string().trim().min(1).max(fieldMax(tagInputSchema.shape.name)))
    .min(1)
    .max(TAGS_MAX)
})

export const aiActionSchema = z.discriminatedUnion('type', [
  createIdea,
  createNote,
  createSnippet,
  createCard,
  createEvent,
  createChecklist,
  createBookmark,
  createWord,
  createClaude,
  createProblem,
  createLibrary,
  createQuestion,
  createTemplate,
  createRedflag,
  createCase,
  createComponent,
  createBoard,
  appendText,
  addTags
])

export type AiAction = z.infer<typeof aiActionSchema>

export type AiActionType = AiAction['type']

export type AiActionOf<K extends AiActionType> = Extract<AiAction, { type: K }>

/** Each action's own object schema: edits are checked against it, the renderer reads its limits. */
export const AI_ACTION_SCHEMAS = Object.fromEntries(
  aiActionSchema.options.map((o) => [o.shape.type.value, o])
) as unknown as { [K in AiActionType]: z.ZodObject }

export const AI_ACTION_TYPES = Object.keys(AI_ACTION_SCHEMAS) as AiActionType[]

/** Actions that change the record open as the context, not create a new one. */
export const EDIT_ACTIONS: ReadonlySet<AiActionType> = new Set(['append_text', 'add_tags'])

/**
 * How «Змінити» shows a field: `line` — one line, `text` — plain text, `markdown` — Markdown, `code` — code,
 * `lines` — a list, one item per line, `list` — a list in one line, comma-separated.
 */
export type AiEditInput = 'line' | 'text' | 'markdown' | 'code' | 'lines' | 'list'

export interface AiEditField {
  key: string
  label: string
  input: AiEditInput
  required?: boolean
  placeholder?: string
}

export interface AiActionMeta {
  /** The record it creates (for edits — the open record's type is taken instead). */
  entity: EntityType
  /** The model's fields, for the system prompt. */
  fields: string
  /** What «Змінити» edits, in order (the title first). */
  edit: AiEditField[]
  /** The field shown as the title on the card. */
  titleKey: string
}
