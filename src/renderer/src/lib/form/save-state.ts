import type { EditView } from './edit-session'

/**
 * What the header of an `auto` record says about its saving (docs/design-system.md → Перегляд і редагування
 * запису): «Зберігається…» / «Збережено · щойно» / «Не збережено — виправте поля». Pure — the hook gives it the
 * session's view and the moment the last save settled.
 */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'invalid' | 'failed'

export interface SaveState {
  status: SaveStatus
  /** When the last save settled (ms), 0 — nothing saved since the record opened. */
  savedAt: number
}

/** The last settled save: when, and whether main rejected it. */
export interface LastSave {
  at: number
  failed: boolean
}

export const NO_SAVE: LastSave = { at: 0, failed: false }

/** Errors first (they are what the person can fix), then typing that hasn't landed, then the last save. */
export function saveStateOf(view: EditView, last: LastSave): SaveState {
  if (view.invalid) return { status: 'invalid', savedAt: last.at }
  if (view.changed) return { status: 'saving', savedAt: last.at }
  if (last.failed) return { status: 'failed', savedAt: last.at }
  return { status: last.at ? 'saved' : 'idle', savedAt: last.at }
}

/** «щойно» within a minute, else the time of day («о 14:05»). */
export function savedWhen(at: number, now: number): string {
  if (now - at < 60_000) return 'щойно'
  return `о ${new Date(at).toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' })}`
}
