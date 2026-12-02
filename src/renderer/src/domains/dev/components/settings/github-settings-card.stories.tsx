import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { STATUS_CONNECTED } from '../../dev.fixtures'
import { GithubSettingsCard } from './github-settings-card'

const meta = {
  title: 'Domains/Dev/Settings/GithubSettingsCard',
  component: GithubSettingsCard,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof GithubSettingsCard>

export default meta
type Story = StoryObj<typeof meta>

/** No token yet: the guide with the field. */
export const NotConnected: Story = {}
export const Connected: Story = {
  decorators: [seeded([[['github', 'status', null], STATUS_CONNECTED]])]
}
