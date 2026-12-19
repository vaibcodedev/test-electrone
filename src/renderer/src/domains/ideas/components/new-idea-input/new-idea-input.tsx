import { memo, useState, type ReactElement } from 'react'
import { MAX } from '@shared/domain/limits'
import { useApiMutation } from '@/api/query'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { QuickAdd } from '@/components/common/record/quick-add'

/** The quick field above the list: a title and Enter make an idea. */
export const NewIdeaInput = memo(function NewIdeaInput({
  onCreated
}: {
  onCreated: (id: string) => void
}): ReactElement {
  const [title, setTitle] = useState('')
  // Enter here creates the idea: it opens for reading with a «Ідею додано» toast, not in «Редагувати» asking
  // «Зберегти» as if it were still a draft.
  const create = useApiMutation('ideas', 'create', {
    openInEdit: false,
    successMessage: 'Ідею додано',
    onSuccess: (idea) => onCreated(idea.id)
  })
  // The title is required: «Створити» shows once it is typed, Enter adds nothing before (useFormGate).
  const { attach, reason, submit } = useFormGate(true, create.isPending)
  return (
    <form
      ref={attach}
      onSubmit={(e) =>
        submit(e, () => {
          if (create.isPending) return
          // Cleared only after the server accepted it: a rejected title stays for fixing.
          create.mutate({ title: title.trim() }, { onSuccess: () => setTitle('') })
        })
      }
    >
      {/* data-page-new: the page has no lime header button, so `N` puts the caret here. */}
      <QuickAdd
        label="Нова ідея"
        data-page-new
        required
        value={title}
        onValueChange={setTitle}
        maxLength={MAX.title}
        placeholder="Нова ідея: назва й Enter"
        reason={reason}
        pending={create.isPending}
      />
    </form>
  )
})
