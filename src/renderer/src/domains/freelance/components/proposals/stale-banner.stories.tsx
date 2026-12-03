import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { StaleBanner } from './stale-banner'
import { PROPOSAL, PROPOSAL_STATUSES_SAMPLE } from '../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const KEY = ['proposals', 'stale', { platformId: 'pl1' }] as const

const meta = {
  title: 'Domains/Freelance/Proposals/StaleBanner',
  component: StaleBanner,
  args: { platformId: 'pl1', onOpen: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof StaleBanner>

export default meta
type Story = StoryObj<typeof meta>

/** Nothing stale: the banner draws nothing. */
export const None: Story = { decorators: [seeded([[KEY, []]])] }
export const One: Story = { decorators: [seeded([[KEY, [PROPOSAL]]])] }
export const Several: Story = {
  decorators: [seeded([[KEY, PROPOSAL_STATUSES_SAMPLE.slice(1, 6)]])]
}
