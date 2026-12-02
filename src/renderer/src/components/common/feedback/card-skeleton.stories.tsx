import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CardSkeleton } from './card-skeleton'

const meta = {
  title: 'Common/Feedback/CardSkeleton',
  component: CardSkeleton,
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CardSkeleton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Short: Story = { args: { height: 140 } }

export const Grid: Story = {
  render: (): ReactElement => (
    <div className="grid w-[40rem] grid-cols-3 gap-3">
      {Array.from({ length: 6 }, (_, i) => (
        <CardSkeleton key={i} height={160} />
      ))}
    </div>
  )
}
