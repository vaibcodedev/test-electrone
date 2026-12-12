/** Ideas, boards, checklists, calendar, notes, local projects and weekly reviews. */

import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { CardRepeat, CardTemplate } from '../../../shared/domain/boards'
import type { DepsReport } from '../../../shared/domain/dev-deps'
import { base } from './base'

/* ───────────── Ideas & boards ───────────── */

export const ideas = sqliteTable(
  'ideas',
  {
    ...base,
    title: text().notNull(),
    body: text().notNull().default(''),
    status: text().notNull().default('inbox'),
    impact: integer().notNull().default(0),
    boardId: text()
  },
  (t) => [index('ideas_status_idx').on(t.status)]
)

export const boards = sqliteTable('boards', {
  ...base,
  title: text().notNull(),
  description: text().notNull().default(''),
  color: text(),
  projectId: text(),
  ideaId: text(),
  archived: integer({ mode: 'boolean' }).notNull().default(false),
  /** «Нова картка з шаблону»: the board's card templates (CardTemplate[]). */
  cardTemplates: text({ mode: 'json' }).$type<CardTemplate[]>().notNull().default([])
})

export const boardColumns = sqliteTable(
  'board_columns',
  {
    id: text().primaryKey(),
    boardId: text()
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    color: text(),
    isDone: integer({ mode: 'boolean' }).notNull().default(false),
    position: real().notNull(),
    /** WIP limit: more live cards than this highlights the column; null — no limit. */
    wipLimit: integer()
  },
  (t) => [index('board_columns_board_idx').on(t.boardId)]
)

export const cards = sqliteTable(
  'cards',
  {
    ...base,
    boardId: text()
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    columnId: text().notNull(),
    title: text().notNull(),
    description: text().notNull().default(''),
    priority: text().notNull().default('none'),
    dueAt: integer(),
    position: real().notNull(),
    completedAt: integer(),
    /**
     * Closed only because its column was made «Готово»: unmaking it reopens just these cards. Any other close or
     * reopen (a move, a restore, a new card) clears the mark, so a card closed by the person keeps its date.
     */
    completedByColumn: integer({ mode: 'boolean' }).notNull().default(false),
    /** Repeat rule (CardRepeat); null — the card doesn't repeat. */
    repeat: text({ mode: 'json' }).$type<CardRepeat>(),
    /** The next card of the series, created when this one reached «Готово» — at most one per card. */
    repeatNextId: text()
  },
  (t) => [index('cards_board_idx').on(t.boardId, t.columnId), index('cards_due_idx').on(t.dueAt)]
)

export const cardChecklist = sqliteTable(
  'card_checklist',
  {
    id: text().primaryKey(),
    cardId: text()
      .notNull()
      .references(() => cards.id, { onDelete: 'cascade' }),
    text: text().notNull(),
    done: integer({ mode: 'boolean' }).notNull().default(false),
    position: real().notNull()
  },
  (t) => [index('card_checklist_card_idx').on(t.cardId)]
)

/* ───────────── Checklists ───────────── */

export const checklists = sqliteTable('checklists', {
  ...base,
  title: text().notNull(),
  description: text().notNull().default(''),
  kind: text().notNull().default('template'),
  templateId: text(),
  projectId: text()
})

export const checklistItems = sqliteTable(
  'checklist_items',
  {
    id: text().primaryKey(),
    checklistId: text()
      .notNull()
      .references(() => checklists.id, { onDelete: 'cascade' }),
    text: text().notNull(),
    hint: text().notNull().default(''),
    section: text().notNull().default(''),
    done: integer({ mode: 'boolean' }).notNull().default(false),
    doneAt: integer(),
    /** When it was last unticked: a tick from the phone made before it loses (phone/inbox/apply-checklists.ts). */
    undoneAt: integer(),
    position: real().notNull()
  },
  (t) => [index('checklist_items_list_idx').on(t.checklistId)]
)

/* ───────────── Calendar ───────────── */

export const events = sqliteTable(
  'events',
  {
    ...base,
    title: text().notNull(),
    description: text().notNull().default(''),
    startAt: integer().notNull(),
    endAt: integer(),
    allDay: integer({ mode: 'boolean' }).notNull().default(false),
    remindMinutes: integer(),
    recurrence: text().notNull().default('none'),
    color: text(),
    remindedFor: integer(),
    /** Second reminder (e.g. a day before + an hour before). */
    remind2Minutes: integer(),
    reminded2For: integer(),
    /** Owner of an auto-created event, e.g. "job_stage" — keeps both sides in sync. */
    sourceType: text(),
    sourceId: text()
  },
  (t) => [index('events_start_idx').on(t.startAt)]
)

/* ───────────── Notes (general) ───────────── */

export const notes = sqliteTable('notes', {
  ...base,
  title: text().notNull(),
  body: text().notNull().default(''),
  folder: text().notNull().default('')
})

/* ───────────── Developer workspace ───────────── */

export const devProjects = sqliteTable('dev_projects', {
  id: text().primaryKey(),
  name: text().notNull(),
  path: text().notNull(),
  notes: text().notNull().default(''),
  editor: text().notNull().default('vscode'),
  mainScript: text().notNull().default(''),
  favorite: integer({ mode: 'boolean' }).notNull().default(false),
  githubRepo: text().notNull().default(''),
  lastOpenedAt: integer(),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull(),
  /** A registry entity (links, search, «Зв’язки»); «Прибрати з Vault» removes the row for good, the trash rarely holds one. */
  deletedAt: integer(),
  /** «Перевірити залежності»: the last result with its date (DepsReport), so npm isn't run on every opening. */
  depsReport: text({ mode: 'json' }).$type<DepsReport>()
})

/* ───────────── Weekly review ───────────── */

export const weeklyReviews = sqliteTable('weekly_reviews', {
  id: text().primaryKey(),
  weekStart: text().notNull().unique(),
  snapshot: text({ mode: 'json' }).$type<unknown>(),
  summary: text().notNull().default(''),
  plan: text().notNull().default(''),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull()
})
