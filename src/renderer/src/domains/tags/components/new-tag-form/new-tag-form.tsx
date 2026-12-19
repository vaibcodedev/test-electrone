import { memo, useState, type ReactElement } from 'react'
import { useApiMutation } from '@/api/query'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { QuickAdd } from '@/components/common/record/quick-add'
import { TAG_LIMITS } from '../../model/limits'

/**
 * «Нова мітка: назва й Enter» of the tags page: creates the tag in `color` and hands it over (the page picks it).
 * Its own state: typing draws the field, not the page; memo — picking a tag (?tag=) leaves it as it was.
 */
export const NewTagForm = memo(function NewTagForm({
  color,
  onCreated
}: {
  /** The colour of the new tag (the next one of the palette). */
  color: string
  onCreated: (id: string) => void
}): ReactElement {
  const { mutateAsync: create, isPending } = useApiMutation('tags', 'create', {
    openInEdit: false
  })
  const [name, setName] = useState('')
  const submit = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    const tag = await create({ name: value, color })
    setName('')
    onCreated(tag.id)
  }
  // The name is required: «Додати» is off while it is empty, Enter adds nothing (useFormGate).
  const { attach, reason, submit: gate } = useFormGate(true, isPending)
  return (
    <form ref={attach} onSubmit={(e) => gate(e, submit)}>
      {/* data-page-new: there is no lime button in the header, so `N` puts the caret here. */}
      <QuickAdd
        label="Нова мітка"
        data-page-new
        required
        value={name}
        onValueChange={setName}
        placeholder="Нова мітка: назва й Enter"
        maxLength={TAG_LIMITS.name}
        reason={reason}
        pending={isPending}
      />
    </form>
  )
})
