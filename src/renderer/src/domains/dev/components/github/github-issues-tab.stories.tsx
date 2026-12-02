import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { ISSUES, REPOS } from '../../dev.fixtures'
import { IssuesTab } from './github-issues-tab'

const meta = {
  title: 'Domains/Dev/Github/IssuesTab',
  component: IssuesTab,
  args: { repo: undefined, onRepoChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof IssuesTab>

export default meta
type Story = StoryObj<typeof meta>

export const WithIssues: Story = {
  decorators: [
    seeded([
      [['github', 'repos', { force: false }], REPOS],
      [['github', 'issues', { force: false }], ISSUES]
    ])
  ]
}
export const Empty: Story = {
  decorators: [seeded([[['github', 'issues', { force: false }], []]])]
}
