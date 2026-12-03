import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TIME_BY } from '../review.fixtures'
import { TimeByCard } from './time-by-card'

const meta = {
  title: 'Domains/Review/TimeByCard',
  component: TimeByCard,
  args: { timeBy: TIME_BY },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TimeByCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** Two groups only: no «Показати ще». */
export const Few: Story = { args: { timeBy: TIME_BY.slice(0, 2) } }
/** A board with a very long name: the name is cut, the bar and the time stay. */
export const LongName: Story = {
  args: {
    timeBy: [
      {
        key: 'board:long',
        label:
          'Редизайн особистого кабінету клієнта з новою системою оплат і звітами для бухгалтерії',
        minutes: 615
      },
      ...TIME_BY.slice(1, 3)
    ]
  }
}
export const Empty: Story = { args: { timeBy: [] } }
