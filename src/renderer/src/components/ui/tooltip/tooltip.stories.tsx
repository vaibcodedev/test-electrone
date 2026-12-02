import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Info } from 'lucide-react'
import { Button } from '../button'
import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip'

const meta = { title: 'UI/Tooltip', component: Tooltip } satisfies Meta<typeof Tooltip>

export default meta
type Story = StoryObj<typeof meta>

/** The app mounts `TooltipProvider` at the root; the stories' decorator does the same. */
export const Hover: Story = {
  render: (): ReactElement => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Пояснення">
          <Info />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Оплату верифіковано</TooltipContent>
    </Tooltip>
  )
}

export const OpenBottom: Story = {
  render: (): ReactElement => (
    <div className="h-24">
      <Tooltip defaultOpen>
        <TooltipTrigger asChild>
          <Button variant="soft">Підказка знизу</Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Текст підказки</TooltipContent>
      </Tooltip>
    </div>
  )
}
