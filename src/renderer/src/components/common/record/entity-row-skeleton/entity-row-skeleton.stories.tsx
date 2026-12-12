import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EntityRowSkeleton } from './entity-row-skeleton'

const meta = {
  title: 'Common/Record/EntityRowSkeleton',
  component: EntityRowSkeleton,
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-96 flex-col rounded-3xl bg-surface p-2.5">
        <Story />
        <Story />
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof EntityRowSkeleton>

export default meta
type Story = StoryObj<typeof meta>

/** Three rows of a «Нещодавнє» card while it loads. */
export const Rows: Story = {}
