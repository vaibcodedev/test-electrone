import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SeverityBadge } from './'

const meta = {
  title: 'Domains/Freelance/RedFlags/SeverityBadge',
  component: SeverityBadge,
  args: { severity: 2 }
} satisfies Meta<typeof SeverityBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Careful: Story = { args: { severity: 1 } }
export const Serious: Story = {}
export const Critical: Story = { args: { severity: 3 } }
export const OnInk: Story = {
  args: { severity: 3, active: true },
  decorators: [
    (Story): ReactElement => (
      <div className="rounded-2xl bg-ink p-3">
        <Story />
      </div>
    )
  ]
}
