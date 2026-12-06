import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProposalClientSection } from './proposal-client-section'
import { PLATFORM, PROPOSAL, PROPOSAL_BARE } from '../../freelance.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** The «Клієнт» section of the proposal editor. */
const meta = {
  title: 'Domains/Freelance/Proposals/ProposalClientSection',
  component: ProposalClientSection,
  args: { proposal: PROPOSAL, platform: PLATFORM, patch: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProposalClientSection>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
export const Empty: Story = { args: { proposal: PROPOSAL_BARE } }
export const View: Story = { decorators: [inRecord(false)] }
