import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PurposeBadge } from './purpose-badge'

const meta = {
  title: 'Domains/Freelance/Templates/PurposeBadge',
  component: PurposeBadge,
  args: { purpose: 'freelance' }
} satisfies Meta<typeof PurposeBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Freelance: Story = {}
export const Jobs: Story = { args: { purpose: 'jobs' } }
export const Any: Story = { args: { purpose: 'any' } }
export const OnInk: Story = {
  args: { onInk: true },
  decorators: [
    (Story): ReactElement => (
      <div className="rounded-2xl bg-ink p-3">
        <Story />
      </div>
    )
  ]
}
