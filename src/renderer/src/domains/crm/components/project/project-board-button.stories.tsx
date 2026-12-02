import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProjectBoardButton } from './project-board-button'

const meta = {
  title: 'Domains/Crm/Project/ProjectBoardButton',
  component: ProjectBoardButton,
  args: { projectId: 'p1', title: 'Редизайн інтернет-магазину' }
} satisfies Meta<typeof ProjectBoardButton>

export default meta
type Story = StoryObj<typeof meta>

/** The project has no board yet: the button creates one. */
export const NoBoard: Story = {}
