import type { ColumnPatch } from '@shared/domain/boards'

/** What the board header does with its board (useBoardActions). */
export interface BoardActions {
  /** A trimmed, non-empty title. */
  rename: (title: string) => void
  setArchived: (archived: boolean) => void
  /** To the trash, then back to the list of boards. */
  remove: () => void
}

/** What the kanban's columns and their «Додати» do (useKanbanActions). */
export interface KanbanActions {
  /** `onAdded` — once the server accepted it: a rejected title stays for fixing. */
  addColumn: (title: string, onAdded: () => void) => void
  addingColumn: boolean
  updateColumn: (id: string, patch: ColumnPatch) => void
  /** `moveCardsTo` — another column for its cards, null sends them to the trash with it. */
  removeColumn: (id: string, moveCardsTo: string | null) => void
  /** `onCreated` — once the server accepted it: the field stays open for the next card. */
  createCard: (columnId: string, title: string, onCreated: () => void) => void
  /** The column a new card is being created in, null when none is. */
  creatingIn: string | null
}

/** What a card's checklist does with its items (useChecklistActions). */
export interface ChecklistActions {
  /** `onAdded` — once the server accepted it: a rejected item stays in the field. */
  add: (text: string, onAdded: () => void) => void
  adding: boolean
  setDone: (id: string, done: boolean) => void
  /** A trimmed, non-empty text. */
  rename: (id: string, text: string) => void
  remove: (id: string) => void
}
