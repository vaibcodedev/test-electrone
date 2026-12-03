import type { Meta, StoryObj } from '@storybook/react-vite'
import { GoalDialog } from './goal-dialog'
import { GOAL, PLATFORMS } from '../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Freelance/Goals/GoalDialog',
  component: GoalDialog,
  args: { open: true, onOpenChange: () => undefined },
  decorators: [seeded([[['platforms', 'list'], PLATFORMS]])]
} satisfies Meta<typeof GoalDialog>

export default meta
type Story = StoryObj<typeof meta>

export const New: Story = {}
export const Edit: Story = {
  args: { goal: { ...GOAL, title: 'Відгуків на тиждень', target: 15 } }
}
export const Closed: Story = { args: { open: false } }
