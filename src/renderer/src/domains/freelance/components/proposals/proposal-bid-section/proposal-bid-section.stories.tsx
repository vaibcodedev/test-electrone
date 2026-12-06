import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProposalBidSection } from './proposal-bid-section'
import { PLATFORM, PROPOSAL } from '../../freelance.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** The «Ставка» section of the proposal editor. */
const meta = {
  title: 'Domains/Freelance/Proposals/ProposalBidSection',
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

export const Fixed: Story = {}
export const Hourly: Story = { args: { proposal: { ...PROPOSAL, bidType: 'hourly' } } }
export const View: Story = { decorators: [inRecord(false)] }
