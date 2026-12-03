import type { ReactElement, Ref } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AddItem } from '../../add-item'

/** Empty checklist: what it's for, then a field for the first item; while reading — a way to get there. */
export function EmptyChecklist({
  checklistId,
  isRun,
  editing,
  onStartAdding,
  inputRef
}: {
  checklistId: string
  isRun: boolean
  editing: boolean
  onStartAdding: () => void
  inputRef: Ref<HTMLInputElement>
}): ReactElement {
  return (
    <div className="flex flex-col items-start gap-2">
      {(!isRun || !editing) && (
        <p className="text-body text-muted-foreground">
          {isRun
            ? 'Пунктів поки немає.'
            : 'Додайте кроки, які повторюєте щоразу, — потім запускайте прогін.'}
        </p>
      )}
      {!editing && (
        <Button variant="soft" size="sm" onClick={onStartAdding}>
          <Plus /> Додати пункти
        </Button>
      )}
      <AddItem checklistId={checklistId} section="" inputRef={inputRef} />
    </div>
  )
}
