import type { Meta, StoryObj } from '@storybook/react-vite'
import { GoalMenu } from './goal-menu'
import { GOAL } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Goals/GoalMenu',
  component: GoalMenu,
  args: { goal: GOAL }
} satisfies Meta<typeof GoalMenu>

export default meta
type Story = StoryObj<typeof meta>

export const Active: Story = {}
export const Paused: Story = { args: { goal: { ...GOAL, active: false } } }
