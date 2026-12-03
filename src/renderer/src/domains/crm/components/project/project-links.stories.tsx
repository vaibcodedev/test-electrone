import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProjectLinks } from './project-links'
import { PROJECT } from '../crm.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Crm/Project/ProjectLinks',
  component: ProjectLinks,
  args: { project: PROJECT, patch: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectLinks>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = { decorators: [inRecord(false)] }
export const Edit: Story = { decorators: [inRecord(true)] }
/** View mode with no links: draws nothing. */
export const ViewEmpty: Story = {
  args: { project: { ...PROJECT, repoUrl: '', stagingUrl: '', prodUrl: '' } },
  decorators: [inRecord(false)]
}
