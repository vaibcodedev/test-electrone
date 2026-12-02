/** Ideas, boards, checklists, calendar events and notes. */

import type { ChipCountsQuery, PageQuery } from '../domain/common'
import type { Idea, IdeaInput, IdeaListQuery, IdeaPatch, IdeaStatus } from '../domain/ideas'
import type {
  Board,
  BoardColumn,
  BoardDetails,
  BoardInput,
  BoardPatch,
  BoardListQuery,
  BoardSummary,
  Card,
  CardDetails,
  CardInput,
  CardMove,
  CardPatch,
  CardFromTemplate,
  CardRepeatOutcome,
  CardTemplate,
  ChecklistEntry,
  ColumnInput,
  ColumnPatch,
  DueCard,
  SaveCardTemplate
} from '../domain/boards'
import type {
  Checklist,
  ChecklistDetails,
  ChecklistInput,
  ChecklistItem,
  ChecklistItemInput,
  ChecklistItemPatch,
  ChecklistKind,
  ChecklistPatch,
  InstantiateInput
} from '../domain/checklists'
import type {
  CalendarEvent,
  CalendarItem,
  DateRange,
  EventInput,
  EventPatch,
  IcsExportInput,
  IcsExportResult
} from '../domain/calendar'
import type { Note, NoteInput, NoteListQuery, NotePatch } from '../domain/notes'
import type { ChipCounts, CrudApi } from './common'

export interface IdeasApi extends CrudApi<Idea, IdeaInput, IdeaPatch, IdeaListQuery> {
  /** Creates a board from the idea (default columns, idea body as first card) and links them. */
  convertToBoard(id: string): Promise<Board>
  counts(query?: ChipCountsQuery): Promise<ChipCounts<IdeaStatus>>
}

export interface BoardsApi extends CrudApi<BoardSummary, BoardInput, BoardPatch, BoardListQuery> {
  details(id: string): Promise<BoardDetails | null>
  addColumn(args: { boardId: string; input: ColumnInput }): Promise<BoardColumn>
  updateColumn(args: { id: string; patch: ColumnPatch }): Promise<BoardColumn>
  /**
   * Hard-deletes a column; its cards move to `moveCardsTo` or are trashed if null. Moved into «Готово», repeating
   * cards get their next card (older versions returned nothing).
   */
  removeColumn(args: { id: string; moveCardsTo: string | null }): Promise<CardRepeatOutcome | void>
  reorderColumns(args: { boardId: string; ids: string[] }): Promise<void>
  /** Creates a card template of the board (no `id`) or replaces one as a whole. */
  saveTemplate(args: SaveCardTemplate): Promise<CardTemplate>
  removeTemplate(args: { boardId: string; id: string }): Promise<void>
  /** «Зберегти як шаблон»: a new template of the card's board from its fields, sub-tasks and tags. */
  templateFromCard(cardId: string): Promise<CardTemplate>
}

export interface CardsApi {
  get(id: string): Promise<CardDetails | null>
  create(input: CardInput): Promise<Card>
  /** `repeatOutcome` — the change of column moved a repeating card into «Готово». */
  update(args: {
    id: string
    patch: CardPatch
  }): Promise<Card & { repeatOutcome?: CardRepeatOutcome }>
  remove(id: string): Promise<void>
  /** Into «Готово» a repeating card gets its next one (older versions returned nothing). */
  move(input: CardMove): Promise<CardRepeatOutcome | void>
  /** Cards with a due date in range (for list/calendar views), optionally limited to one board. */
  due(args: { from: number; to: number; boardId?: string }): Promise<DueCard[]>
  addCheck(args: { cardId: string; text: string }): Promise<ChecklistEntry>
  updateCheck(args: { id: string; text?: string; done?: boolean }): Promise<ChecklistEntry>
  removeCheck(id: string): Promise<void>
  reorderChecks(args: { cardId: string; ids: string[] }): Promise<void>
  /** «Нова картка з шаблону»: at the end of the column, with the template's sub-tasks and tags. */
  fromTemplate(args: CardFromTemplate): Promise<Card>
}

export interface ChecklistsApi {
  list(
    args?: { kind?: ChecklistKind; search?: string; tagId?: string; favorite?: boolean } & PageQuery
  ): Promise<Checklist[]>
  /** Number of templates and runs (for the tab chips). */
  counts(): Promise<{ template: number; run: number }>
  get(id: string): Promise<ChecklistDetails | null>
  create(input: ChecklistInput): Promise<Checklist>
  update(args: { id: string; patch: ChecklistPatch }): Promise<Checklist>
  remove(id: string): Promise<void>
  /** Creates a run (copy) from a template. */
  instantiate(input: InstantiateInput): Promise<Checklist>
  /** Unticks every item of a run. */
  reset(id: string): Promise<void>
  addItem(input: ChecklistItemInput): Promise<ChecklistItem>
  updateItem(args: { id: string; patch: ChecklistItemPatch }): Promise<ChecklistItem>
  removeItem(id: string): Promise<void>
  reorderItems(args: { checklistId: string; ids: string[] }): Promise<void>
  /** Creates a template from JSON (checklistImportSchema) in one transaction. */
  importTemplate(json: unknown): Promise<Checklist>
}

export interface EventsApi extends CrudApi<CalendarEvent, EventInput, EventPatch> {
  /** Everything placed on the calendar in a range: events (expanded recurrences), card deadlines, payments, project deadlines. */
  feed(range: DateRange): Promise<CalendarItem[]>
  /**
   * Saves the chosen sources as an .ics file: main asks where (its own save dialog) and writes it. null — the
   * person cancelled the dialog.
   */
  exportIcs(input: IcsExportInput): Promise<IcsExportResult | null>
}

export type NotesApi = CrudApi<Note, NoteInput, NotePatch, NoteListQuery> & {
  /** Distinct folders in use. */
  folders(): Promise<string[]>
  /** Live notes per folder ('' = without a folder), under the same search and tag as `list`. */
  folderCounts(query?: ChipCountsQuery): Promise<{ folder: string; count: number }[]>
}
