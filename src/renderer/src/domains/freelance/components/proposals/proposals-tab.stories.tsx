import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProposalsTab } from './proposals-tab'
import { PLATFORM, PROPOSAL_STATUSES_SAMPLE } from '../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Freelance/Proposals/ProposalsTab',
  component: ProposalsTab,
  args: { platform: PLATFORM, onNew: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-[560px]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProposalsTab>

export default meta
type Story = StoryObj<typeof meta>

export const EmptyPlatform: Story = {
  decorators: [seeded([[['proposals', 'stale', { platformId: 'pl1' }], []]])]
}
export const Kanban: Story = {
  decorators: [
    seeded([
      [['proposals', 'stale', { platformId: 'pl1' }], []],
      [['proposals', 'list', { platformId: 'pl1' }], PROPOSAL_STATUSES_SAMPLE],
      [
        ['proposals', 'niches'],
        ['E-commerce', 'SaaS']
      ]
    ])
  ]
}
