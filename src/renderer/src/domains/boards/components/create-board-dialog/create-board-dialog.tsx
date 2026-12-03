import { type ReactElement, useState } from 'react'
import { useNavigate } from 'react-router'
import { useApiMutation } from '@/api/query'
import { Field } from '@/components/common/form/field'
import { FormDialog } from '@/components/common/form/form-dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useUi } from '@/stores/ui-store'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'
import { BOARD_LIMITS, BOARD_REQUIRED } from '../../model/constants'

function CreateBoardDialogForm({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
}): ReactElement {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const create = useApiMutation('boards', 'create', {
    onSuccess: (board) => {
      // The name is already typed in this dialog: the board opens for reading, not as a fresh draft that
      // «Скасувати»/Esc would purge together with the cards added to it.
      useUi.getState().takeCreated(board.id)
      onOpenChange(false)
      setTitle('')
      setDescription('')
      navigate(`/boards/${board.id}`)
    }
  })
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Нова дошка"
      description="Колонки «Беклог → У роботі → Рев’ю → Готово» створяться самі, їх можна змінити."
      submitLabel="Створити дошку"
      pending={create.isPending}
      onSubmit={() => create.mutate({ title: title.trim(), description })}
      className="sm:max-w-md"
    >
      <Field label="Назва" htmlFor="board-title" required={BOARD_REQUIRED.title}>
        <Input
          id="board-title"
          autoFocus
          value={title}
          maxLength={BOARD_LIMITS.title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Напр.: Bloom Store — редизайн"
        />
      </Field>
      <Field label="Опис (необов’язково)">
        <Textarea
          value={description}
          maxLength={BOARD_LIMITS.description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Мета, посилання, домовленості…"
        />
      </Field>
    </FormDialog>
  )
}

/** Opens clean every time: created anew on each opening (freshOnOpen). */
export const CreateBoardDialog = freshOnOpen(CreateBoardDialogForm)
