import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '../button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '../sheet'

const meta = { title: 'UI/Sheet', component: Sheet } satisfies Meta<typeof Sheet>

export default meta
type Story = StoryObj<typeof meta>

function renderSheet(side: 'top' | 'right' | 'bottom' | 'left', open?: boolean): ReactElement {
  return (
    <Sheet defaultOpen={open}>
      <SheetTrigger asChild>
        <Button variant="soft">Відкрити ({side})</Button>
      </SheetTrigger>
      <SheetContent side={side}>
        <SheetHeader>
          <SheetTitle>Запис</SheetTitle>
          <SheetDescription>Шторка з деталями запису.</SheetDescription>
        </SheetHeader>
        <SheetFooter>
          <Button variant="lime">Зберегти</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

export const Right: Story = { render: (): ReactElement => renderSheet('right') }

export const OpenRight: Story = { render: (): ReactElement => renderSheet('right', true) }

export const Left: Story = { render: (): ReactElement => renderSheet('left') }

export const Bottom: Story = { render: (): ReactElement => renderSheet('bottom') }
