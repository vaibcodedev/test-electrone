import { useState, type ReactElement } from 'react'
import { MAX } from '@shared/domain/limits'
import { Plus } from 'lucide-react'
import { useApiMutation } from '@/api/query'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { useFormGate } from '@/hooks/form/use-form-gate'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'

/** The quick field above the list: a title and Enter make an idea. */
export function NewIdeaInput({ onCreated }: { onCreated: (id: string) => void }): ReactElement {
  const [title, setTitle] = useState('')
  // Enter here creates the idea: it opens for reading with a «Ідею додано» toast, not in «Редагувати» asking
  // «Зберегти» as if it were still a draft.
  const create = useApiMutation('ideas', 'create', {
    openInEdit: false,
    successMessage: 'Ідею додано',
    onSuccess: (idea) => onCreated(idea.id)
  })
  // The title is required: «+» is off while it is empty (with the reason), Enter adds nothing.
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
      <InputGroup className="h-11">
        {/* data-page-new: the page has no lime header button, so `N` puts the caret here. */}
        <InputGroupInput
          data-page-new
          required
          aria-label="Нова ідея"
          value={title}
          maxLength={MAX.title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Нова ідея…"
          className="pl-4 text-body"
        />
        <InputGroupAddon align="inline-end">
          <DisabledHint reason={reason} label="Додати ідею">
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              className="rounded-full"
              disabled={!!reason || create.isPending}
              aria-label="Додати ідею"
            >
              <Plus />
            </InputGroupButton>
          </DisabledHint>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
