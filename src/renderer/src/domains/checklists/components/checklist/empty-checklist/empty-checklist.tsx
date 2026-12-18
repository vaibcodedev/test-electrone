import type { ReactElement, Ref } from 'react'
import { AddItem } from '../../add-item'

/** Empty checklist: what a template is for, then the field for the first item (the record is always editable). */
export function EmptyChecklist({
  checklistId,
  isRun,
  inputRef
}: {
  checklistId: string
  isRun: boolean
  inputRef: Ref<HTMLInputElement>
}): ReactElement {
  return (
    <div className="flex flex-col items-start gap-2">
      {!isRun && (
        <p className="text-body text-muted-foreground">
          Додайте кроки, які повторюєте щоразу, — потім запускайте шаблон.
        </p>
      )}
      <AddItem checklistId={checklistId} section="" inputRef={inputRef} />
    </div>
  )
}
