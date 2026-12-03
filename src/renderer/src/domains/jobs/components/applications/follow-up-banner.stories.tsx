import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FollowUpBanner } from './follow-up-banner'
import { APPLICATIONS } from '../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Jobs/Applications/FollowUpBanner',
  component: FollowUpBanner,
  args: { onOpen: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FollowUpBanner>

export default meta
type Story = StoryObj<typeof meta>

/** Nothing to follow up: the banner draws nothing. */
export const None: Story = { decorators: [seeded([])] }
export const One: Story = {
  decorators: [seeded([[['jobs', 'followUps'], APPLICATIONS.slice(1, 2)]])]
}
export const Several: Story = {
  decorators: [seeded([[['jobs', 'followUps'], APPLICATIONS.slice(1, 6)]])]
}
