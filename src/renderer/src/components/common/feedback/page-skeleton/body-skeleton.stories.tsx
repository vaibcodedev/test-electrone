import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BodySkeleton } from './body-skeleton'

const meta = {
  title: 'Common/Feedback/BodySkeleton',
  component: BodySkeleton,
  args: { delay: 0 },
  decorators: [
    (Story): ReactElement => (
      <div className="h-96 overflow-hidden">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BodySkeleton>

export default meta
type Story = StoryObj<typeof meta>

/** The page already drew its header; only the body is loading. */
export const List: Story = { args: { kind: 'list' } }

export const Grid: Story = { args: { kind: 'grid' } }

export const Board: Story = { args: { kind: 'board' } }
