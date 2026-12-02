import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '../button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '../alert-dialog'

const meta = { title: 'UI/AlertDialog', component: AlertDialog } satisfies Meta<typeof AlertDialog>

export default meta
type Story = StoryObj<typeof meta>

function renderConfirm(open?: boolean): ReactElement {
  return (
    <AlertDialog defaultOpen={open}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">Видалити</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Видалити запис?</AlertDialogTitle>
          <AlertDialogDescription>
            Запис потрапить у кошик, його можна відновити.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Скасувати</AlertDialogCancel>
          <AlertDialogAction variant="destructive">Видалити</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export const Closed: Story = { render: (): ReactElement => renderConfirm() }

export const Open: Story = { render: (): ReactElement => renderConfirm(true) }
