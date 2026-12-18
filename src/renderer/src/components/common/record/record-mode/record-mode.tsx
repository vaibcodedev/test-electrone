import { Fragment, useMemo, useState, type ReactElement, type ReactNode } from 'react'
import { CurrentRecordContext } from '@/hooks/record/use-current-record'
import { useHoldWhileInvalid } from '@/hooks/form/use-hold-while-invalid'
import { useEditingMark } from '@/hooks/record/use-editing-mark'
import { DetailModeContext, type DetailMode } from '../detail-mode-model'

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
  const recordType = mode.record?.type
  const recordId = mode.record?.id
  const current = useMemo(
    () => (recordType && recordId ? { type: recordType, id: recordId } : null),
    [recordType, recordId]
  )
  // A field with an error inside holds «Зберегти» (and the autosaves) until it is fixed.
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  useHoldWhileInvalid(root, mode.editing ? mode.holdInvalid : undefined)
  useEditingMark(mode.editing && !mode.auto)
  return (
    <DetailModeContext.Provider value={mode}>
      <CurrentRecordContext.Provider value={current}>
        <div
          ref={setRoot}
          data-detail-mode={mode.editing ? 'edit' : 'view'}
          data-save-model={mode.auto ? 'auto' : undefined}
          className="contents"
        >
          <Fragment key={mode.epoch}>{children}</Fragment>
        </div>
      </CurrentRecordContext.Provider>
    </DetailModeContext.Provider>
  )
}
