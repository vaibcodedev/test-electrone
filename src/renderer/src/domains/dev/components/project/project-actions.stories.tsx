import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROJECT, PROJECT_MISSING, PROJECT_RUNNING } from '../../dev.fixtures'
import { ProjectActions } from './project-actions'

const meta = {
  title: 'Domains/Dev/Project/ProjectActions',
  component: ProjectActions,
  args: { project: PROJECT },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-96 flex-wrap items-center gap-2">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectActions>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}
/** The main script runs: «Зупинити», the dev server's address. */
export const Running: Story = { args: { project: PROJECT_RUNNING } }
/** The folder is gone: nothing to open or run, the timer stays. */
export const MissingFolder: Story = { args: { project: PROJECT_MISSING } }
