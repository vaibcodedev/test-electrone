import { type ReactElement, useState } from 'react'
import { Plus } from 'lucide-react'
import { MAX } from '@shared/domain/limits'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import type { KanbanActions } from '../../../model/actions'

/** «Нова колонка» after the last column. */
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
      {/* Dashed = an empty slot; once you type it becomes a normal field (no dashed border under the focus ring). */}
      <InputGroup className="h-12 rounded-3xl border-dashed bg-transparent has-[input:focus]:border-solid has-[input:focus]:bg-foreground/4">
        <InputGroupAddon>
          <Plus />
        </InputGroupAddon>
        <InputGroupInput
          value={title}
          maxLength={MAX.label}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Нова колонка"
          aria-label="Назва нової колонки"
        />
        {title.trim() && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton type="submit" size="xs" variant="default" disabled={pending}>
              Додати
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
    </form>
  )
}
