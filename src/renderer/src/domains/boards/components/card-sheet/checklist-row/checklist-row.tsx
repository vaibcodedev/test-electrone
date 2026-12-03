import { type ReactElement, useId } from 'react'
import { X } from 'lucide-react'
import type { ChecklistEntry } from '@shared/domain/boards'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { IconAction } from '@/components/common/actions/icon-action'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { cn } from '@/lib/utils'
import { ENTRY_MAX } from '../../../model/constants'

/** A checklist item: ticks in any mode, its text is a field only while editing. */
export function ChecklistRow({ entry }: { entry: ChecklistEntry }): ReactElement {
  const update = useApiMutation('cards', 'updateCheck')
  const remove = useApiMutation('cards', 'removeCheck')
  const [text, setText] = useAutosave(
    entry.text,
    (t) => t.trim() && update.mutate({ id: entry.id, text: t.trim() })
  )
  const readOnly = useReadOnly()
  const cbId = useId()
  return (
    <li className="group flex items-center gap-2.5 rounded-xl px-2 py-1 hover:bg-foreground/6">
      <Checkbox
        id={cbId}
        checked={entry.done}
        onCheckedChange={(done) => update.mutate({ id: entry.id, done: !!done })}
        aria-label={entry.text}
      />
      {/* A tick works in any mode: while reading, the text is the checkbox's label and toggles it too. */}
      {/* px-2.5 in both modes: the text keeps its place on E, and the field's text doesn't touch its border. */}
      {readOnly ? (
        <Label
          htmlFor={cbId}
          className={cn(
            'min-w-0 flex-1 cursor-pointer px-2.5 py-1.5 text-body leading-snug font-normal text-foreground wrap-anywhere',
            entry.done && 'text-muted-foreground'
          )}
        >
          {entry.text}
        </Label>
      ) : (
        <Input
          value={text}
          maxLength={ENTRY_MAX}
          onChange={(e) => setText(e.target.value)}
          aria-label="Текст пункту"
          className={cn('h-8 min-w-0 flex-1 px-2.5', entry.done && 'text-muted-foreground')}
        />
      )}
      {/* Hidden until hover, but shown as soon as the keyboard reaches the row (WCAG 2.4.7). */}
      <IconAction
        label="Видалити пункт"
        data-edit-only
        onClick={() => remove.mutate(entry.id)}
        className="text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 hover:text-destructive"
      >
        <X />
      </IconAction>
    </li>
  )
}
