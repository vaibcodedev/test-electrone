import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import type { RecordSnapshot } from '@shared/api'
import { saveModelOf, type EntityType } from '@shared/entity-types'
import { api, ApiError } from '@/api/client'
import { reportError } from '@/api/errors'
import { flushAndSettle, invalidateAll, lastAutosaveFailed, mutationsSettled } from '@/api/query'
import { EditSession, hasUnsaved, saveBlockOf } from '@/lib/form/edit-session'
import {
  dropUnsentAutosaves,
  flushAllAutosaves,
  hasPendingAutosaves,
  resetAllAutosaves
} from '@/hooks/form/use-autosave'
import { useUi, type CloseAsk } from '@/stores/ui-store'
import { usePublishOpenRecord } from '@/hooks/record/use-open-record'
import { activeElement, takeLeftField } from '@/lib/ui/focus'
import { NO_SAVE } from '@/lib/form/save-state'
import type { DetailMode } from './detail-mode-model'
import { autoMode, discardDraft, revertTo } from './auto-mode'

/**
 * Mode state for a record editor: view first, edit right away for a record created a moment ago.
 * Editing is a transaction from the user's point of view: fields autosave (nothing is lost on a crash),
 * but «Зберегти» confirms, «Скасувати» reverts to the snapshot taken on «Редагувати» — and a record created
 * in this session disappears entirely. Leaving with unsaved changes asks «Зберегти зміни?».
 * «Зберегти» is off until there is something to save and while a field shows an error (EditSession): an
 * invalid value is never autosaved, and leaving without saving brings back the stored values.
 * A type with `saveModel: 'auto'` gets none of that: always editing, saving itself (autoMode).
 */
export function useRecordMode(id: string, type?: EntityType): DetailMode {
  const auto = saveModelOf(type) === 'auto'
  // Peek during render, take after commit: a render React throws away (Suspense while the record loads) must
  // not eat the one-shot flag, or the mounted editor opens a just-created record in view mode.
  const [isNew] = useState(() => !!useUi.getState().justCreated[id])
  useEffect(() => {
    if (isNew) useUi.getState().takeCreated(id)
  }, [id, isNew])
  const [editing, setEditing] = useState(isNew || auto)
  // The open record of the window: Ctrl+Shift+T starts the timer on it.
  usePublishOpenRecord(type, id)
  // State, not a ref: the context must see «no longer fresh» after «Зберегти», or a title re-mounted on E
  // would select itself again.
  const [fresh, setFresh] = useState(isNew)
  // Bumped when changes are thrown away: the record body remounts (DetailPane, RecordMode).
  const [epoch, setEpoch] = useState(0)
  // The snapshot is a promise: «Скасувати» pressed before it arrived waits for it instead of reverting nothing.
  const snap = useRef<Promise<RecordSnapshot | null>>(Promise.resolve(null))

  useEffect(() => {
    if (!editing || !type) {
      snap.current = Promise.resolve(null)
      return
    }
    snap.current = api.records.snapshot({ type, id }).catch((e) => {
      reportError(e, 'detail-mode:snapshot')
      // Without a snapshot «Скасувати» can't revert: say so now, not silently later.
      toast.warning('«Скасувати» зараз недоступне — зміни зберігатимуться одразу')
      return null
    })
  }, [editing, id, type])

  // One session per mounted editor: its hold functions stay the same, so effects that take them don't re-run.
  const [session] = useState(
    () =>
      new EditSession({
        pending: hasPendingAutosaves,
        settled: mutationsSettled,
        onValid: flushAllAutosaves
      })
  )
  // `auto`: when the last save settled and whether main took it («Збережено»); once saves settle, nothing is unsaved.
  const [lastSave, setLastSave] = useState(NO_SAVE)
  // Does the record differ from the snapshot? null — no type or no snapshot: typing alone decides.
  useEffect(() => {
    session.setCheck(async () => {
      if (auto) {
        setLastSave({ at: Date.now(), failed: lastAutosaveFailed() })
        return false
      }
      const s = await snap.current
      if (!type || !s) return null
      return api.records.changed({ ref: { type, id }, snapshot: s }).catch((e) => {
        reportError(e, 'detail-mode:changed')
        return null
      })
    })
  }, [id, type, session, auto])
  const view = useSyncExternalStore(session.subscribe, session.getView)
  // «Зберегти зміни?» belongs to this editor: asked only while it is mounted (the answer to «anything changed?»
  // comes from main, and the page may be left meanwhile — the question then stayed over the next page), and taken
  // down with it (its answers would act on a record nobody sees any more).
  const mounted = useRef(false)
  const asked = useRef<CloseAsk | null>(null)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const ui = useUi.getState()
      if (asked.current && ui.closeAsk === asked.current) ui.askClose(null)
      asked.current = null
    }
  }, [])
  useEffect(() => {
    if (!editing) return
    session.start()
    return () => session.stop()
  }, [editing, session])

  return useMemo<DetailMode>(() => {
    if (auto) {
      const record = type ? { id, type } : undefined
      const bump = (): void => setEpoch((n) => n + 1)
      // Back at the opened state: nothing saved since opening — the status is «Автозбереження» again and the way back is off.
      const revert = (): Promise<boolean> =>
        revertTo(record, snap.current, bump).then((ok) => {
          if (ok) setLastSave(NO_SAVE)
          return ok
        })
      return { ...autoMode({ session, view, last: lastSave, record, epoch }), revert }
    }
    const ref = type ? { type, id } : null
    // Unsaved-edit failures from the last flush (server rejected a field): saving must not pretend success.
    const last = { failed: 0 }
    /** Pending autosaves first, then ask the server whether anything differs from the snapshot. */
    const hasChanges = async (): Promise<boolean> => {
      // Wait for the saves to land: otherwise «changed» is asked before the last keystrokes reach main.
      last.failed = (await flushAndSettle()).failed
      // An open inline form, a field with an error or a value it holds back is an unsaved change: leaving asks
      // instead of dropping what was typed.
      if (hasUnsaved({ ...session.getView(), changed: false }) || hasPendingAutosaves()) return true
      const s = await snap.current
      if (!ref || !s) return false
      return api.records.changed({ ref, snapshot: s }).catch((e) => {
        reportError(e, 'detail-mode:changed')
        return false
      })
    }
    /** The reason «Зберегти» can't go through whatever changed: a field with an error, an open inline form. */
    const blocked = (): string | undefined => saveBlockOf(session.getView(), true)
    const save = async (): Promise<boolean> => {
      const changed = await hasChanges()
      if (last.failed > 0) {
        // The field's own error toast already said what; stay in edit mode so the text isn't lost.
        toast.error('Не все збережено — виправте поле з помилкою й натисніть «Зберегти» ще раз')
        return false
      }
      const block = blocked()
      if (block) {
        // The button is off then; this is for the question «Зберегти зміни?» and any other caller. Leaving edit
        // mode would close an inline form with the typed stage, or keep an error nobody can see in view mode.
        toast.warning(block)
        return false
      }
      if (fresh && ref) {
        // An explicit «Зберегти» keeps a new record even under the default title and empty: as an «empty draft»
        // it vanished on leaving the page, and the next «+ Створити» reused it instead of adding a new one.
        await api.records.keep(ref).catch((e) => reportError(e, 'detail-mode:keep'))
      }
      setFresh(false)
      setEditing(false)
      // A value the module didn't store (an emptied title) shows the stored one again.
      dropUnsentAutosaves()
      if (changed || fresh) toast.success('Збережено')
      return true
    }
    const cancel = ref
      ? async (close?: () => void): Promise<boolean> => {
          // Pending saves must land before the revert, or they'd arrive after it and undo it.
          await flushAndSettle()
          const s = await snap.current
          // Nothing to take back (an entry added and kept, a word typed and erased): leave quietly — a revert
          // would say «Зміни скасовано» about nothing.
          if (s && !fresh && !(await hasChanges())) {
            dropUnsentAutosaves()
            setEditing(false)
            return true
          }
          if (s) {
            try {
              await api.records.revert({ ref, snapshot: s })
            } catch (e) {
              // The technical reason goes to the log, not to the person; a rule the rollback would break (a debt's
              // history before its start) is said in its own words.
              toast.error(
                e instanceof ApiError && e.code === 'USER'
                  ? e.message
                  : 'Не вдалося скасувати зміни. Спробуйте ще раз.',
                { duration: 8000 }
              )
              reportError(e, 'detail-mode:revert')
              return false
            }
          }
          // Every field shows the stored value again: drafts of the editor's autosaves (including values an error
          // held back) and, by remounting the body, whatever the fields typed into their own state.
          resetAllAutosaves()
          setEpoch((n) => n + 1)
          // A record created a moment ago and then cancelled shouldn't stay as an empty leftover.
          if (fresh) {
            const discarded = await api.trash.discardNew(ref).catch((e) => {
              reportError(e, 'detail-mode:discardNew')
              return false
            })
            invalidateAll()
            setEditing(false)
            if (discarded) {
              toast('Запис не створено')
              close?.()
            }
            return true
          }
          invalidateAll()
          if (s) toast('Зміни скасовано')
          setEditing(false)
          return true
        }
      : undefined
    /**
     * An untouched new record left by Esc / ✕: only an empty draft (a DRAFT_TITLES name, nothing else — the
     * server checks) disappears. A name typed before creating it (quick add, a form) keeps the record:
     * only «Скасувати» means «don't create it». true — the draft is gone.
     */
    const dropDraft = (): Promise<boolean> => discardDraft(ref)
    /** Puts up «Зберегти зміни?» (CloseConfirmHost) — unless this editor is gone by the time it is known. */
    const askClose = (q: CloseAsk): void => {
      if (!mounted.current) return
      asked.current = q
      useUi.getState().askClose(q)
    }
    /** Leave editing (Esc): asks only when something actually changed. */
    const exit = (close?: () => void): void => {
      // The field Esc came from (the shortcut layer blurred it), or what holds focus (Esc in a sheet).
      const returnTo = takeLeftField() ?? activeElement()
      void hasChanges().then((changed) => {
        if (!changed) {
          dropUnsentAutosaves()
          if (!fresh) return setEditing(false)
          return void dropDraft().then((gone) => {
            setFresh(false)
            setEditing(false)
            if (gone) {
              toast('Запис не створено')
              close?.()
            }
          })
        }
        // `fresh` changes the dialog's description (CloseConfirmHost).
        askClose({
          keep: () => void save(),
          discard: () => void cancel?.(close),
          fresh,
          blocked: blocked(),
          returnTo
        })
      })
    }
    const confirmClose = (close: () => void): void => {
      if (!editing || !ref) return close()
      const returnTo = activeElement()
      void hasChanges().then((changed) => {
        // Untouched: just close; an untouched new record goes only if it is an empty draft (sheets and pages
        // have no pane cleanup of their own) — and says so, like Esc (`exit`): leaving silently looked as if
        // «Нова добірка» had done nothing.
        if (!changed) {
          if (fresh) void dropDraft().then((gone) => gone && toast('Запис не створено'))
          return close()
        }
        askClose({
          // A rejected field or a failed revert keeps the record open, so the typed text isn't lost.
          keep: () => void save().then((ok) => ok && close()),
          discard: () => void cancel?.().then((ok) => ok && close()),
          fresh,
          blocked: blocked(),
          returnTo
        })
      })
    }
    const record = type ? { id, type } : undefined
    return {
      editing,
      setEditing,
      fresh,
      save,
      cancel,
      exit,
      confirmClose,
      holdOpen: session.holdOpen,
      holdInvalid: session.holdInvalid,
      saveBlock: editing ? saveBlockOf(view, fresh) : undefined,
      epoch,
      record
    }
  }, [editing, fresh, id, type, session, view, epoch, auto, lastSave])
}
