import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RowSkeleton } from './row-skeleton'

const meta = {
  title: 'Common/Feedback/RowSkeleton',
  component: RowSkeleton,
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RowSkeleton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** Under 52px the meta line is dropped. */
export const Compact: Story = { args: { height: 44 } }

export const List: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-1.5">
      {Array.from({ length: 5 }, (_, i) => (
        <RowSkeleton key={i} />
      ))}
    </div>
  )
}
