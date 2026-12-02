import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProjectRow } from './project-row'
import { PLATFORMS, PROJECT, PROJECT_HOURLY, PROJECT_OVERDUE } from '../crm.fixtures'
import { seed } from '../crm.decorators'

const meta = {
  title: 'Domains/Crm/Project/ProjectRow',
  component: ProjectRow,
  args: { project: PROJECT },
  decorators: [
    seed([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectRow>

export default meta
type Story = StoryObj<typeof meta>

/** Due in two days: the «soon» tone. */
export const DueSoon: Story = {}
export const Hourly: Story = { args: { project: PROJECT_HOURLY } }
export const Overdue: Story = { args: { project: PROJECT_OVERDUE } }
export const WithoutClient: Story = { args: { showClient: false } }
export const Paused: Story = { args: { project: { ...PROJECT, status: 'paused' } } }
export const Done: Story = { args: { project: { ...PROJECT, status: 'done', dueAt: null } } }
export const LongTitle: Story = {
  args: {
    project: {
      ...PROJECT,
      title: 'Масштабна міграція застарілої монолітної системи обліку на мікросервісну архітектуру'
    }
  }
}
