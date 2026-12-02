import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Terms } from './project-terms'
import { PLATFORMS, PROJECT, PROJECT_HOURLY } from '../crm.fixtures'
import { inRecord, seed } from '../crm.decorators'

const meta = {
  title: 'Domains/Crm/Project/Terms',
  component: Terms,
  args: { project: PROJECT, patch: () => undefined },
  decorators: [
    seed([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Terms>

export default meta
type Story = StoryObj<typeof meta>

export const ViewFixed: Story = { decorators: [inRecord(false)] }
export const ViewHourly: Story = {
  args: { project: PROJECT_HOURLY },
  decorators: [inRecord(false)]
}
export const EditFixed: Story = { decorators: [inRecord(true)] }
export const EditHourly: Story = {
  args: { project: PROJECT_HOURLY },
  decorators: [inRecord(true)]
}
