import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROJECT, PROJECT_MISSING, PROJECT_RUNNING } from '../../../dev.fixtures'
import { ProjectFields } from './'

const meta = {
  title: 'Domains/Dev/Project/ProjectFields',
  component: ProjectFields,
  args: { project: PROJECT, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectFields>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Running: Story = { args: { project: PROJECT_RUNNING } }
export const MissingFolder: Story = { args: { project: PROJECT_MISSING } }
