import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { COMMITS, REPOS } from '../../dev.fixtures'
import { CommitsTab } from './github-commits-tab'

const meta = {
  title: 'Domains/Dev/Github/CommitsTab',
  component: CommitsTab,
  args: { repo: undefined, onRepoChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CommitsTab>

export default meta
type Story = StoryObj<typeof meta>

export const WithCommits: Story = {
  decorators: [
    seeded([
      [['github', 'repos', { force: false }], REPOS],
      [['github', 'commits', { force: false }], COMMITS]
    ])
  ]
}
export const Empty: Story = {
  decorators: [seeded([[['github', 'commits', { force: false }], []]])]
}
