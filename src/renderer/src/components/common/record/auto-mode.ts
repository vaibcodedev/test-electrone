import { toast } from 'sonner'
import type { RecordSnapshot } from '@shared/api'
import type { EntityType } from '@shared/entity-types'
import { api, ApiError } from '@/api/client'
import { reportError } from '@/api/errors'
import { flushAndSettle, invalidateAll } from '@/api/query'
import { resetAllAutosaves } from '@/hooks/form/use-autosave'
import type { EditSession, EditView } from '@/lib/form/edit-session'
import { saveStateOf, type LastSave } from '@/lib/form/save-state'
import type { DetailMode } from './detail-mode-model'

export const NOT_SAVED = 'Не збережено — виправте поля'

const stay = (): void => undefined

/**
 * Esc / ✕ of an `auto` record: the last keystrokes go out first, then the record closes. A field with an error (or a
 * value main rejected) keeps the record open — closing would lose what was typed; the toast offers to close anyway.
 */
async function leave(session: EditSession, close?: () => void): Promise<void> {
  const { failed } = await flushAndSettle()
  if (!session.getView().invalid && !failed) return close?.()
  toast.warning(NOT_SAVED, {
    action: close && {
      label: 'Закрити без збереження',
      onClick: () => {
        resetAllAutosaves()
        close()
      }
    }
  })
}

/** «Повернути як було»: the record goes back to the snapshot taken when it was opened; the fields show it again. */
export async function revertTo(
  ref: { id: string; type: EntityType } | undefined,
  snap: Promise<RecordSnapshot | null>,
  bump: () => void
): Promise<boolean> {
  // Pending saves land first, or they'd arrive after the revert and undo it.
  await flushAndSettle()
  const s = await snap
  if (!ref || !s) return false
  try {
    await api.records.revert({ ref, snapshot: s })
  } catch (e) {
    toast.error(
      e instanceof ApiError && e.code === 'USER'
        ? e.message
        : 'Не вдалося повернути запис. Спробуйте ще раз.',
      { duration: 8000 }
    )
    reportError(e, 'auto-mode:revert')
    return false
  }
  resetAllAutosaves()
  bump()
  invalidateAll()
  toast('Повернуто як було на момент відкриття')
  return true
}

/**
 * An untouched new `explicit` record left by Esc / ✕: only an empty draft (a DRAFT_TITLES name, nothing else — the
 * server checks) disappears. true — the draft is gone.
 */
export function discardDraft(ref: { id: string; type: EntityType } | null): Promise<boolean> {
  if (!ref) return Promise.resolve(false)
  return api.trash.discardDraft(ref).then(
    (gone) => {
      if (gone) invalidateAll()
      return gone
    },
    (e) => {
      reportError(e, 'detail-mode:discardDraft')
      return false
    }
  )
}

/**
 * The mode of a record whose type saves itself (`saveModel: 'auto'`): always editing, no «Зберегти» / «Скасувати».
 * The session holds autosaves while a field shows an error and tells the header when the last save settled
 * (`saveState`); the snapshot taken on opening is the way back («Повернути як було», `revertTo`, added by the hook).
 */
export function autoMode({
  session,
  view,
  last,
  record,
  epoch
}: {
  session: EditSession
  view: EditView
  last: LastSave
  record?: { id: string; type: EntityType }
  epoch: number
}): DetailMode {
  const close = (done?: () => void): void => void leave(session, done)
  return {
    editing: true,
    setEditing: stay,
    auto: true,
    exit: close,
    confirmClose: close,
    holdOpen: session.holdOpen,
    holdInvalid: session.holdInvalid,
    saveState: saveStateOf(view, last),
    epoch,
    record
  }
}
