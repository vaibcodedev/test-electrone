import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RowsSkeleton } from './rows-skeleton'

const meta = {
  title: 'Domains/Freelance/Overview/RowsSkeleton',
  component: RowsSkeleton,
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RowsSkeleton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
