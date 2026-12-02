import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ListCard } from './list-card'

const meta = {
  title: 'Common/Data/ListCard',
  component: ListCard,
  args: {
    title: 'Останні ідеї',
    children: (
      <ul className="flex flex-col gap-2 text-body">
        <li>Додати темну тему до розширення</li>
        <li>Перенести нотатки в базу знань</li>
        <li>Огляд бібліотек для графіків</li>
      </ul>
    )
  },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-sm">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ListCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithAction: Story = {
  args: {
    action: (
      <Button variant="subtle" size="xs">
        Усі <ArrowRight />
      </Button>
    )
  }
}
