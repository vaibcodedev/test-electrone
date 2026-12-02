import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from './field'
import { FormDialog } from './form-dialog'

const meta = {
  title: 'Common/Form/FormDialog',
  component: FormDialog,
  args: {
    open: false,
    onOpenChange: () => undefined,
    title: 'Нова дошка',
    submitLabel: 'Створити',
    onSubmit: () => undefined,
    children: null
  }
} satisfies Meta<typeof FormDialog>

export default meta
type Story = StoryObj<typeof meta>

function Demo({
  initial,
  pending,
  startOpen
}: {
  initial: string
  pending?: boolean
  startOpen?: boolean
}): ReactElement {
  const [open, setOpen] = useState(!!startOpen)
  const [name, setName] = useState(initial)
  const editing = initial !== ''
  return (
    <>
      <Button variant="lime" onClick={() => setOpen(true)}>
        {editing ? 'Редагувати' : 'Створити'}
      </Button>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? 'Редагувати дошку' : 'Нова дошка'}
        description="Колонки можна змінити пізніше."
        submitLabel={editing ? 'Зберегти' : 'Створити'}
        pending={pending}
        values={editing ? { name } : undefined}
        onSubmit={() => setOpen(false)}
      >
        <Field label="Назва" htmlFor="board-name" required>
          <Input
            id="board-name"
            value={name}
            maxLength={200}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
      </FormDialog>
    </>
  )
}

/** Create form: the submit stays off while the required name is empty, with the reason in the footer. */
export const Create: Story = { render: (): ReactElement => <Demo initial="" startOpen /> }
/** Edit form: «Зберегти» is off with «Змін немає» until something differs. */
export const Edit: Story = { render: (): ReactElement => <Demo initial="Мій канбан" startOpen /> }
export const Pending: Story = {
  render: (): ReactElement => <Demo initial="Мій канбан" pending startOpen />
}
export const Closed: Story = { render: (): ReactElement => <Demo initial="" /> }
