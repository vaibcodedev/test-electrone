import { CurrentRecordContext } from '@/hooks/use-current-record'
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
  type RefObject
} from 'react'
import { DetailModeContext, type DetailMode } from './detail-mode-context'

export {
  DetailModeContext,
  EditableScope,
  useDetailMode,
  useReadOnly,
  type DetailMode
} from './detail-mode-context'
import { toast } from 'sonner'
import type { RecordSnapshot } from '@shared/api'
import type { EntityType } from '@shared/entity-types'
import { api } from '@/lib/api'
import { reportError } from '@/lib/error-reporting'
import { flushAndSettle, invalidateAll, mutationsSettled } from '@/lib/query'
import { EditSession, hasUnsaved, saveBlockOf } from '@/lib/edit-session'
import {
  dropUnsentAutosaves,
  flushAllAutosaves,
  hasPendingAutosaves,
  resetAllAutosaves
} from '@/hooks/use-autosave'
import { useHoldWhileInvalid } from '@/hooks/use-hold-while-invalid'
import { Check, Pencil, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { useUi, type CloseAsk } from '@/stores/ui-store'
import { DisabledHint } from './disabled-hint'

/**
 * Mode state for a record editor: view first, edit right away for a record created a moment ago.
 * Editing is a transaction from the user's point of view: fields autosave (nothing is lost on a crash),
 * but «Зберегти» confirms, «Скасувати» reverts to the snapshot taken on «Редагувати» — and a record created
 * in this session disappears entirely. Leaving with unsaved changes asks «Зберегти зміни?».
 * «Зберегти» is off until there is something to save and while a field shows an error (EditSession): an
 * invalid value is never autosaved, and leaving without saving brings back the stored values.
 */
export function useRecordMode(id: string, type?: EntityType): DetailMode {
  // Peek during render, take after commit: a render React throws away (Suspense while the record loads) must
  // not eat the one-shot flag, or the mounted editor opens a just-created record in view mode.
  const [isNew] = useState(() => !!useUi.getState().justCreated[id])
  useEffect(() => {
    if (isNew) useUi.getState().takeCreated(id)
  }, [id, isNew])
  const [editing, setEditing] = useState(isNew)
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
  // Does the record differ from the snapshot? null — no type or no snapshot: typing alone decides.
  useEffect(() => {
    session.setCheck(async () => {
      const s = await snap.current
      if (!type || !s) return null
      return api.records.changed({ ref: { type, id }, snapshot: s }).catch((e) => {
        reportError(e, 'detail-mode:changed')
        return null
      })
    })
  }, [id, type, session])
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
    const ref = type ? { type, id } : null
    // Unsaved-edit failures from the last flush (server rejected a field): saving must not pretend success.
    let lastFailed = 0
    /** Pending autosaves first, then ask the server whether anything differs from the snapshot. */
    const hasChanges = async (): Promise<boolean> => {
      // Wait for the saves to land: otherwise «changed» is asked before the last keystrokes reach main.
      lastFailed = (await flushAndSettle()).failed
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
      if (lastFailed > 0) {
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
              // The technical reason goes to the log, not to the person.
              toast.error('Не вдалося скасувати зміни. Спробуйте ще раз.')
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
    const dropDraft = (): Promise<boolean> =>
      ref
        ? api.trash.discardDraft(ref).then(
            (gone) => {
              if (gone) invalidateAll()
              return gone
            },
            (e) => {
              reportError(e, 'detail-mode:discardDraft')
              return false
            }
          )
        : Promise.resolve(false)
    /** Puts up «Зберегти зміни?» (CloseConfirmHost) — unless this editor is gone by the time it is known. */
    const askClose = (q: CloseAsk): void => {
      if (!mounted.current) return
      asked.current = q
      useUi.getState().askClose(q)
    }
    /** Leave editing (Esc): asks only when something actually changed. */
    const exit = (close?: () => void): void => {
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
          blocked: blocked()
        })
      })
    }
    const confirmClose = (close: () => void): void => {
      if (!editing || !ref) return close()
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
          blocked: blocked()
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
  }, [editing, fresh, id, type, session, view, epoch])
}

/** Wrap a custom record editor (sheet, page) so its fields follow the view/edit mode. */
export function RecordMode({
  mode,
  children
}: {
  mode: DetailMode
  children: ReactNode
}): ReactElement {
  // A record page (checklist, board, moodboard, vacancy…) is the «current record» like a DetailPane: the «[[»
  // menu leaves it out, so a text can't link to the record it belongs to (a link that opened nothing).
  const current = useMemo(
    () => (mode.record ? { type: mode.record.type, id: mode.record.id } : null),
    [mode.record?.type, mode.record?.id]
  )
  // A field with an error inside holds «Зберегти» (and the autosaves) until it is fixed.
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  useHoldWhileInvalid(root, mode.editing ? mode.holdInvalid : undefined)
  return (
    <DetailModeContext.Provider value={mode}>
      <CurrentRecordContext.Provider value={current}>
        <div ref={setRoot} data-detail-mode={mode.editing ? 'edit' : 'view'} className="contents">
          <Fragment key={mode.epoch}>{children}</Fragment>
        </div>
      </CurrentRecordContext.Provider>
    </DetailModeContext.Provider>
  )
}

/**
 * «Редагувати» in view mode; «Скасувати» + «Зберегти» while editing. E edits, Esc leaves editing
 * (asks «Зберегти зміни?» when something changed). `onClose` closes the record after cancelling a new one.
 * «Зберегти» is off — with the reason in its tooltip (DisabledHint) — until something changed, while a field shows
 * an error and while an inline form is open.
 */
export function EditToggle({
  mode,
  onClose
}: {
  mode: DetailMode
  onClose?: () => void
}): ReactElement {
  if (!mode.editing)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="soft" size="sm" data-edit-detail onClick={() => mode.setEditing(true)}>
            <Pencil /> Редагувати
          </Button>
        </TooltipTrigger>
        <TooltipContent>Редагувати · E</TooltipContent>
      </Tooltip>
    )
  const block = mode.saveBlock
  return (
    <span className="flex items-center gap-1">
      {/* Esc target for the global shortcut layer: invisible, but not display:none (offsetParent check). */}
      <Button
        variant="ghost"
        size="sm"
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        data-close-detail
        onClick={() => (mode.exit ? mode.exit(onClose) : mode.setEditing(false))}
      />
      {mode.cancel && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="soft" size="sm" onClick={() => void mode.cancel?.(onClose)}>
              <Undo2 /> Скасувати
            </Button>
          </TooltipTrigger>
          {/* A record created a moment ago is not reverted but discarded («Запис не створено»). */}
          <TooltipContent>
            {mode.fresh ? 'Не створювати запис' : 'Повернути все як було до «Редагувати»'}
          </TooltipContent>
        </Tooltip>
      )}
      {block ? (
        // Off with the reason on hover and on focus: a disabled button gets neither, its wrapper does.
        <DisabledHint reason={block}>
          <Button variant="lime" size="sm" data-save disabled>
            <Check /> Зберегти
          </Button>
        </DisabledHint>
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="lime"
              size="sm"
              data-save
              onClick={() => void (mode.save ? mode.save() : mode.setEditing(false))}
            >
              <Check /> Зберегти
            </Button>
          </TooltipTrigger>
          {/* No «· Esc»: Esc leaves editing and asks «Зберегти зміни?», it doesn't save. */}
          <TooltipContent>Зберегти й повернутися до перегляду</TooltipContent>
        </Tooltip>
      )}
    </span>
  )
}

/** «Натисніть «Редагувати» або E, щоб …» — the one wording of «fill this in» (DetailPane's empty hint too). */
export function EditHintText({ action = 'додати' }: { action?: string }): ReactElement {
  return (
    <>
      Натисніть «Редагувати» або <Kbd>E</Kbd>, щоб {action}.
    </>
  )
}

/**
 * An empty section in view mode: what is missing + how to add it («Етапів ще немає. Натисніть «Редагувати» або E,
 * щоб додати.»). `children` is the first sentence, with its full stop.
 */
export function EditHint({
  children,
  action,
  className
}: {
  children: ReactNode
  action?: string
  className?: string
}): ReactElement {
  return (
    <p className={cn('text-body leading-relaxed text-muted-foreground', className)}>
      {children} <EditHintText action={action} />
    </p>
  )
}

/**
 * «Зберегти зміни?» dialog for exit / confirmClose; mounted once in AppShell. Esc = keep editing. While a field shows
 * an error (or an inline form is open) «Зберегти» is off with the reason, and the text says Esc goes back to fix it.
 */
export function CloseConfirmHost(): ReactElement {
  const ask = useUi((s) => s.closeAsk)
  const clear = useUi((s) => s.askClose)
  // A record created a moment ago isn't reverted by «Не зберігати» but not created at all (exit / confirmClose).
  const fresh = ask?.fresh === true
  const blocked = ask?.blocked
  const discard = fresh
    ? '«Не зберігати» не створить запис.'
    : '«Не зберігати» поверне все як було до «Редагувати».'
  // What to fix, the way back to it, and what the other choice does.
  const blockedText = fresh
    ? 'або оберіть «Не зберігати»: запис не буде створено.'
    : 'або оберіть «Не зберігати»: усе стане як було до «Редагувати».'
  return (
    <AlertDialog open={!!ask} onOpenChange={(o) => !o && clear(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Зберегти зміни?</AlertDialogTitle>
          <AlertDialogDescription>
            {blocked
              ? `${blocked} (Esc — назад до правки) ${blockedText}`
              : fresh
                ? `Запис ще не збережено. ${discard}`
                : `Запис змінено, але зміни ще не збережено. ${discard}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={() => {
              ask?.discard()
              clear(null)
            }}
          >
            Не зберігати
          </AlertDialogCancel>
          {blocked ? (
            <DisabledHint reason={blocked}>
              <AlertDialogAction disabled>Зберегти</AlertDialogAction>
            </DisabledHint>
          ) : (
            <AlertDialogAction
              onClick={() => {
                ask?.keep()
                clear(null)
              }}
            >
              Зберегти
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Record editors inside a Sheet: Radix closes the sheet itself on Esc / outside click, bypassing
 * «Зберегти зміни?». The editor publishes its mode into this ref; the sheet routes closing through it.
 */
export function useModeRef(): RefObject<DetailMode | null> {
  return useRef<DetailMode | null>(null)
}

/** Call inside the editor: keeps the sheet's ref pointed at the current mode. */
export function usePublishMode(
  ref: RefObject<DetailMode | null> | undefined,
  mode: DetailMode
): void {
  useEffect(() => {
    if (!ref) return
    ref.current = mode
    return () => {
      ref.current = null
    }
  }, [ref, mode])
}

/** `onOpenChange` for <Sheet> and `onEscapeKeyDown` for <SheetContent> of a record editor. */
export function guardSheet(
  ref: RefObject<DetailMode | null>,
  close: () => void
): { onOpenChange: (open: boolean) => void; onEscapeKeyDown: (e: KeyboardEvent) => void } {
  return {
    onOpenChange: (open: boolean): void => {
      if (open) return
      const m = ref.current
      if (m?.confirmClose) m.confirmClose(close)
      else close()
    },
    onEscapeKeyDown: (e: KeyboardEvent): void => {
      const m = ref.current
      // Esc while editing leaves editing first (same as a DetailPane), the next Esc closes.
      if (m?.editing) {
        e.preventDefault()
        if (m.exit) m.exit(close)
        else m.setEditing(false)
      }
    }
  }
}
