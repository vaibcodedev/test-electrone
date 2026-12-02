import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { BoardProjectLink } from './board-project-link'

const meta = {
  title: 'Domains/Boards/BoardProjectLink',
  component: BoardProjectLink,
  args: { projectId: 'p1' }
} satisfies Meta<typeof BoardProjectLink>

export default meta
type Story = StoryObj<typeof meta>

export const Linked: Story = {
  decorators: [withSeed([[['projects', 'get', 'p1'], { id: 'p1', title: 'Редизайн магазину' }]])]
}
/** The project is not loaded (or deleted): the link renders nothing. */
export const NotLoaded: Story = {}
