import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProposalCard } from './proposal-card'
import { NOW, PROPOSAL, PROPOSAL_BARE } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Proposals/ProposalCard',
  component: ProposalCard,
  args: { proposal: PROPOSAL, currency: 'USD', now: NOW, creditsName: 'Connects' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProposalCard>

export default meta
type Story = StoryObj<typeof meta>

export const Sent: Story = {}
export const Starred: Story = { args: { proposal: { ...PROPOSAL, starred: true } } }
export const Hourly: Story = {
  args: { proposal: { ...PROPOSAL, bidType: 'hourly', bidAmount: 35 } }
}
export const Draft: Story = { args: { proposal: PROPOSAL_BARE } }
export const NoCredits: Story = { args: { creditsName: undefined } }
export const Dragging: Story = { args: { dragging: true } }
export const LongTitle: Story = {
  args: { proposal: { ...PROPOSAL, jobTitle: 'Масштабний проєкт '.repeat(8) } }
}
