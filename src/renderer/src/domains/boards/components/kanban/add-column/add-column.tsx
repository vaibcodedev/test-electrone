import { type ReactElement, useState } from 'react'
import { MAX } from '@shared/domain/limits'
import { QuickAdd } from '@/components/common/record/quick-add'
import type { KanbanActions } from '../../../model/actions'

/** «Нова колонка» after the last column: the quick field (QuickAdd) at a column's width and corner. */
export function AddColumn({
  onAdd,
  pending
}: {
  onAdd: KanbanActions['addColumn']
  pending: boolean
}): ReactElement {
  const [title, setTitle] = useState('')
  return (
    <form
      className="w-65 shrink-0"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim() || pending) return
        // Cleared only after the server accepted it: a rejected title stays for fixing.
        onAdd(title.trim(), () => setTitle(''))
      }}
    >
      <QuickAdd
        label="Нова колонка"
        aria-label="Назва нової колонки"
        value={title}
        onValueChange={setTitle}
        maxLength={MAX.label}
        placeholder="Нова колонка"
        pending={pending}
        className="h-12 rounded-3xl"
      />
    </form>
  )
}
