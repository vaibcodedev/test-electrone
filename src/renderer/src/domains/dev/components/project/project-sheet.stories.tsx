import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROJECT } from '../../dev.fixtures'
import { ProjectSheet } from './project-sheet'

const meta = {
  title: 'Domains/Dev/Project/ProjectSheet',
  component: ProjectSheet,
  args: { project: PROJECT, onClose: () => undefined }
} satisfies Meta<typeof ProjectSheet>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const Closed: Story = { args: { project: null } }
