import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ISSUE } from '../../dev.fixtures'
import { IssueRow } from './issue-row'

const meta = {
  title: 'Domains/Dev/Github/IssueRow',
  component: IssueRow,
  args: { issue: ISSUE },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof IssueRow>

export default meta
type Story = StoryObj<typeof meta>

export const Issue: Story = {}
export const PullRequest: Story = { args: { issue: { ...ISSUE, isPullRequest: true, labels: [] } } }
export const LongTitle: Story = {
  args: {
    issue: {
      ...ISSUE,
      title: 'Дуже довга назва задачі, що не вміщується в один рядок і обрізається '.repeat(2)
    }
  }
}
