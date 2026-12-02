import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProposalBoard } from './proposal-board'
import { PROPOSAL_STATUSES_SAMPLE } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Proposals/ProposalBoard',
  component: ProposalBoard,
  args: {
    proposals: PROPOSAL_STATUSES_SAMPLE,
    currency: 'USD',
    creditsName: 'Connects',
    onOpen: () => undefined
  }
} satisfies Meta<typeof ProposalBoard>

export default meta
type Story = StoryObj<typeof meta>

export const Pipeline: Story = {}
export const Empty: Story = { args: { proposals: [] } }
