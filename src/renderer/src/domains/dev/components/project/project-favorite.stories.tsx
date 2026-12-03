import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROJECT } from '../../dev.fixtures'
import { ProjectFavorite } from './project-favorite'

const meta = {
  title: 'Domains/Dev/Project/ProjectFavorite',
  component: ProjectFavorite,
  args: { project: PROJECT },
  decorators: [
    (Story): ReactElement => (
      <div className="flex">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectFavorite>

export default meta
type Story = StoryObj<typeof meta>

export const Off: Story = { args: { project: { ...PROJECT, favorite: false } } }
export const On: Story = { args: { project: { ...PROJECT, favorite: true } } }
