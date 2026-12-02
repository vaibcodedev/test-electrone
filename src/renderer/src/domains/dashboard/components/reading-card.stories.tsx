import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { READING } from '../dashboard.fixtures'
import { ReadingCard } from './reading-card'

const meta = {
  title: 'Domains/Dashboard/ReadingCard',
  component: ReadingCard,
  args: { reading: READING, className: 'col-span-6' },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ReadingCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { reading: [] } }
