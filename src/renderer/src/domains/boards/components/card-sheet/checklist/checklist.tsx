import { type ReactElement, useState } from 'react'
import { Plus } from 'lucide-react'
import type { CardDetails } from '@shared/domain/boards'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { SectionLabel } from '@/components/common/data/section-label'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { ProgressLine } from '@/components/common/data/progress-line'
import { ENTRY_MAX } from '../../../model/constants'
import type { ChecklistActions } from '../../../model/actions'
import { ChecklistRow } from '../checklist-row'

/** A card's checklist: progress, the items and, while editing, a field for the next one. */
export function Checklist({
  card,
  actions
}: {
  card: Pick<CardDetails, 'checklist'>
  /** The card's checklist requests (useChecklistActions). */
  actions: ChecklistActions
}): ReactElement | null {
  const [text, setText] = useState('')
  const readOnly = useReadOnly()
  const done = card.checklist.filter((c) => c.done).length
  const n = card.checklist.length
  // While reading, a card without a checklist shows no empty «Чек-лист» heading.
  if (readOnly && card.checklist.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>Чек-лист</SectionLabel>
      {n > 0 && <ProgressLine value={done} total={n} states={card.checklist.map((c) => c.done)} />}
      <ul className="-mx-2 flex flex-col">
        {card.checklist.map((e) => (
          <ChecklistRow
            key={e.id}
            entry={e}
            onDone={(done) => actions.setDone(e.id, done)}
            onRename={(t) => actions.rename(e.id, t)}
            onRemove={() => actions.remove(e.id)}
          />
        ))}
        {/* The next item, laid out like the items: «+» where the checkboxes are and a field as wide as theirs. A
            separate form with its own indent and a big «+» button looked detached. */}
        <li data-edit-only className="flex items-center gap-2.5 rounded-xl px-2 py-1">
          <Plus aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <form
            className="flex min-w-0 flex-1 items-center gap-2.5"
            onSubmit={(e) => {
              e.preventDefault()
              if (!text.trim() || actions.adding) return
              // Cleared only after the server accepted it: a rejected item stays in the field.
              actions.add(text.trim(), () => setText(''))
            }}
          >
            <Input
              value={text}
              maxLength={ENTRY_MAX}
              onChange={(e) => setText(e.target.value)}
              placeholder="Додати пункт"
              aria-label="Новий пункт"
              className="h-8 min-w-0 flex-1 px-2.5"
            />
            {/* Appears once there is something to add; Enter does the same. */}
            {text.trim() && (
              <Button type="submit" variant="soft" size="xs" disabled={actions.adding}>
                Додати
              </Button>
            )}
          </form>
        </li>
      </ul>
    </section>
  )
}
