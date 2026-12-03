import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProposalBidSection } from './proposal-bid-section'
import { ProposalClientSection } from './proposal-client-section'
import { PLATFORM, PROPOSAL, PROPOSAL_BARE } from '../freelance.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** The «Ставка» and «Клієнт» sections of the proposal editor. */
const meta = {
  title: 'Domains/Freelance/Proposals/Sections',
  component: ProposalBidSection,
  args: { proposal: PROPOSAL, platform: PLATFORM, patch: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProposalBidSection>

export default meta
type Story = StoryObj<typeof meta>

export const BidFixed: Story = {}
export const BidHourly: Story = { args: { proposal: { ...PROPOSAL, bidType: 'hourly' } } }
export const BidView: Story = { decorators: [inRecord(false)] }
export const ClientFilled: Story = {
  render: (args): ReactElement => <ProposalClientSection {...args} />
}
export const ClientEmpty: Story = {
  render: (args): ReactElement => <ProposalClientSection {...args} proposal={PROPOSAL_BARE} />
}
export const ClientView: Story = {
  decorators: [inRecord(false)],
  render: (args): ReactElement => <ProposalClientSection {...args} />
}
