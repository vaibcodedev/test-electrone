import { useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { MAX } from '@shared/domain/limits'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { useFormGate } from '@/hooks/form/use-form-gate'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'

/**
 * «+ Назва» above the list of a section whose records save themselves (`saveModel: 'auto'`): a typed title and Enter
 * create the record and open it beside the list — there is no empty «Нова …» record before that. `N` puts the caret
 * here (data-page-new). The title is required: «+» is off while it is empty, Enter adds nothing; a title main
 * rejected stays for fixing. `create` is the module's mutation (`useApiMutation(ns, 'create', { openInEdit: false })`).
 */
export function QuickCreate({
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
      // Room for the focus ring: the list column clips whatever sticks out of it.
      className="max-w-xl shrink-0 p-1"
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
      {/* A ghost row, not a pill with a button: the dashed outline is the «+ Поле» language, the corner the tiles'. */}
      <InputGroup className="h-11 rounded-2xl border-dashed bg-transparent has-[[data-slot=input-group-control]:focus-visible]:border-solid">
        <InputGroupAddon align="inline-start">
          <Plus aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          data-page-new
          required
          autoFocus={autoFocus}
          aria-label={label}
          value={title}
          maxLength={maxLength}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={placeholder}
          className="pl-0 text-body"
        />
        {/* Only with a title typed: an empty field has nothing to submit, and a dead button was the clutter. */}
        {title.trim() && (
          <InputGroupAddon align="inline-end">
            <DisabledHint reason={reason} label={`Створити: ${label.toLowerCase()}`}>
              <InputGroupButton
                type="submit"
                size="sm"
                variant="default"
                className="rounded-full"
                disabled={!!reason || pending}
                aria-label={`Створити: ${label.toLowerCase()}`}
              >
                Створити
              </InputGroupButton>
            </DisabledHint>
          </InputGroupAddon>
        )}
      </InputGroup>
    </form>
  )
}
