import { memo, useState, type ReactElement } from 'react'
import { MAX } from '@shared/domain/limits'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { QuickAdd } from '@/components/common/record/quick-add'

/**
 * «+ Назва» above the list of a section whose records save themselves (`saveModel: 'auto'`): a typed title and Enter
 * create the record and open it beside the list — there is no empty «Нова …» record before that. `N` puts the caret
 * here (data-page-new). The title is required: «Створити» shows only once it is typed, Enter adds nothing before; a
 * title main rejected stays for fixing. `create` is the module's mutation
 * (`useApiMutation(ns, 'create', { openInEdit: false })`). The look is `QuickAdd`'s.
 */
export const QuickCreate = memo(function QuickCreate({
  label,
  placeholder,
  maxLength = MAX.title,
  pending,
  create,
  onCreated,
  autoFocus
}: {
  /** The field's spoken name and the button's: «Нова проблема». */
  label: string
  placeholder: string
  maxLength?: number
  pending: boolean
  create: (title: string) => Promise<{ id: string }>
  onCreated: (id: string) => void
  /** Takes the caret when it appears (a field opened by a button: «Нова добірка» in a popover). */
  autoFocus?: boolean
}): ReactElement {
  const [title, setTitle] = useState('')
  const { attach, reason, submit } = useFormGate(true, pending)
  return (
    <form
      ref={attach}
      className="max-w-xl shrink-0"
      onSubmit={(e) =>
        submit(e, () =>
          create(title.trim()).then(
            (created) => {
              setTitle('')
              onCreated(created.id)
            },
            // The mutation's own toast said why; the title stays for fixing.
            () => undefined
          )
        )
      }
    >
      <QuickAdd
        label={label}
        data-page-new
        required
        autoFocus={autoFocus}
        value={title}
        onValueChange={setTitle}
        maxLength={maxLength}
        placeholder={placeholder}
        reason={reason}
        pending={pending}
      />
    </form>
  )
})
