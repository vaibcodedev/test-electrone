import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { REPOS } from '../../dev.fixtures'
import { ReposTab } from './github-repos-tab'

const meta = {
  title: 'Domains/Dev/Github/ReposTab',
  component: ReposTab,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ReposTab>

export default meta
type Story = StoryObj<typeof meta>

export const WithRepos: Story = {
  decorators: [seeded([[['github', 'repos', { force: false }], REPOS]])]
}
export const NoRepos: Story = {
  decorators: [seeded([[['github', 'repos', { force: false }], []]])]
}
