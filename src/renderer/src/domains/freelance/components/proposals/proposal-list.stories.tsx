import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProposalList } from './proposal-list'
import { PROPOSAL_STATUSES_SAMPLE } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Proposals/ProposalList',
  component: ProposalList,
  args: {
    proposals: PROPOSAL_STATUSES_SAMPLE,
    currency: 'USD',
    creditsName: 'Connects',
    activeId: null,
    onOpen: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="h-[480px] max-w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProposalList>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const ActiveRow: Story = { args: { activeId: 'pr3' } }
export const WithoutCredits: Story = { args: { creditsName: '' } }
export const Loading: Story = { args: { proposals: [], loading: true } }
export const Empty: Story = { args: { proposals: [] } }
export const LoadingMore: Story = { args: { hasMore: true, loadingMore: true } }
