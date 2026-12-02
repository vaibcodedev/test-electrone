import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '../button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger
} from '../popover'

const meta = { title: 'UI/Popover', component: Popover } satisfies Meta<typeof Popover>

export default meta
type Story = StoryObj<typeof meta>

function renderPopover(open?: boolean): ReactElement {
  return (
    <div className="h-48">
      <Popover defaultOpen={open}>
        <PopoverTrigger asChild>
          <Button variant="soft">Фільтри</Button>
        </PopoverTrigger>
        <PopoverContent>
          <PopoverHeader>
            <PopoverTitle>Фільтри</PopoverTitle>
            <PopoverDescription>Оберіть, що показувати в списку.</PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export const Closed: Story = { render: (): ReactElement => renderPopover() }

export const Open: Story = { render: (): ReactElement => renderPopover(true) }
