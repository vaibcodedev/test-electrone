import type { EntityType } from '@shared/entity-types'
import { createContext, useContext } from 'react'
import type { SaveState } from '@/lib/form/save-state'

/**
 * View / edit mode of an open record (docs/design-system.md → Просмотр и редактирование).
 * Kept free of UI imports so shadcn wrappers (`components/ui`) can read and reset it without cycles.
 */
export interface DetailMode {
  editing: boolean
  setEditing: (editing: boolean) => void
  /** Created a moment ago: opens in edit mode with the title focused (docs/quality-pass.md §3). */
  fresh?: boolean
  /** «Зберегти»: flush autosaves and return to view mode. false — a field was rejected, still editing. */
  save?: () => Promise<boolean>
  /**
   * Revert to the state when editing started; a record created a moment ago is discarded (then `close`).
   * false — the revert failed and the record stays as it is.
   */
  cancel?: (close?: () => void) => Promise<boolean>
  /** Esc while editing: leave edit mode, asking «Зберегти зміни?» if something changed. */
  exit?: (close?: () => void) => void
  /** Close the record; asks «Зберегти / Не зберігати» if something changed while editing. */
  confirmClose?: (close: () => void) => void
  /**
   * An inline form inside the record is open («+ Етап», «+ Доступ», «Вручну»): «Зберегти» waits until it is
   * added or cancelled instead of closing it with the typed text. `what` names it in the warning («етап»).
   * Call while the form is open; the returned function releases it.
   */
  holdOpen?: (what?: string) => () => void
  /**
   * Why «Зберегти» can't be pressed right now — «Змін немає», «Виправте поля з помилками», «Спершу додайте або
   * скасуйте етап»; undefined while editing with something to save (docs/design-system.md → Просмотр и редактирование).
   */
  saveBlock?: string
  /**
   * A field of the record shows an error: «Зберегти» is off and autosaves keep their values until it's fixed.
   * Taken by the record's container while an `aria-invalid` / `data-invalid` field is inside (useHoldWhileInvalid).
   */
  holdInvalid?: () => () => void
  /**
   * Bumped when changes are thrown away («Скасувати», «Не зберігати»): the record body remounts, so text typed into
   * a field's own state (a number out of range, a half-typed value) doesn't come back on the next «Редагувати».
   */
  epoch?: number
  /** The record this mode belongs to (useRecordMode with a type): RecordMode tells the «[[» menu to skip it. */
  record?: { id: string; type: EntityType }
  /**
   * The record's type saves itself (`saveModel: 'auto'`, shared/entity-types): always editable, no «Редагувати» /
   * «Зберегти» / «Скасувати»; the header shows `saveState` instead, Esc and ✕ close after the last save landed.
   */
  auto?: boolean
  /** `auto` only: «Зберігається…» / «Збережено» / «Не збережено — виправте поля». */
  saveState?: SaveState
  /** `auto` only: back to the record as it was when opened (its snapshot). false — nothing was reverted. */
  revert?: () => Promise<boolean>
}

export const ALWAYS_EDIT: DetailMode = { editing: true, setEditing: () => undefined }

export const DetailModeContext = createContext<DetailMode>(ALWAYS_EDIT)

export function useDetailMode(): DetailMode {
  return useContext(DetailModeContext)
}

/** true when the surrounding record pane is in view mode (fields render as read-only text). */
export function useReadOnly(): boolean {
  return !useContext(DetailModeContext).editing
}
