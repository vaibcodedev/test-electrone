import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROJECT, PROJECT_MISSING, PROJECT_RUNNING } from '../../dev.fixtures'
import { ProjectFacts } from './project-facts'

const meta = {
  title: 'Domains/Dev/Project/ProjectFacts',
  component: ProjectFacts,
  args: { project: PROJECT },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-96 flex-wrap items-center gap-1.5">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectFacts>

export default meta
type Story = StoryObj<typeof meta>

export const Repository: Story = {}
export const Running: Story = { args: { project: PROJECT_RUNNING } }
export const MissingFolder: Story = { args: { project: PROJECT_MISSING } }
