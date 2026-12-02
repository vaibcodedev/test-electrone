import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '../button'
import { Input } from '../input'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '../dialog'

const meta = { title: 'UI/Dialog', component: Dialog } satisfies Meta<typeof Dialog>

export default meta
type Story = StoryObj<typeof meta>

function renderDialog(open?: boolean): ReactElement {
  return (
    <Dialog defaultOpen={open}>
      <DialogTrigger asChild>
        <Button variant="lime">Нова нотатка</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Нова нотатка</DialogTitle>
          <DialogDescription>Назва потрібна, решту можна додати пізніше.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Input placeholder="Назва" />
        </DialogBody>
        <DialogFooter>
          <Button variant="soft">Скасувати</Button>
          <Button variant="lime">Створити</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export const Closed: Story = { render: (): ReactElement => renderDialog() }

export const Open: Story = { render: (): ReactElement => renderDialog(true) }
