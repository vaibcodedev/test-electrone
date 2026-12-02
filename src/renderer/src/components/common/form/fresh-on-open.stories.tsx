import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from './field'
import { FormDialog } from './form-dialog'
import { freshOnOpen } from './fresh-on-open'

const meta = { title: 'Common/Form/freshOnOpen' } satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

function NoteDialogBody({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const [text, setText] = useState('')
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Нова нотатка"
      submitLabel="Створити"
      onSubmit={() => onOpenChange(false)}
    >
      <Field label="Текст" htmlFor="fresh-text">
        <Input id="fresh-text" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
    </FormDialog>
  )
}

const NoteDialog = freshOnOpen(NoteDialogBody)

function Demo(): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="soft" onClick={() => setOpen(true)}>
        Відкрити
      </Button>
      <NoteDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

/** Type something, cancel, open again: the dialog is created anew and opens empty. */
export const ClearOnEveryOpen: Story = { render: (): ReactElement => <Demo /> }
