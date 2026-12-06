import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ListCard } from './'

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

/** Narrower than 18rem: the action goes under the title instead of squeezing it. */
export const NarrowWithAction: Story = {
  args: { ...WithAction.args, title: 'Нещодавно змінювалось' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-60">
        <Story />
      </div>
    )
  ]
}

/** In a grid row next to a long list: as tall as its own list, not stretched into an empty card. */
export const NextToLongList: Story = {
  render: (args): ReactElement => (
    <div className="grid w-2xl grid-cols-2 gap-3">
      <ListCard {...args} title="Закріплено">
        <p className="text-body">Один запис</p>
      </ListCard>
      <ListCard {...args} />
    </div>
  )
}
