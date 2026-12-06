import type { Meta, StoryObj } from '@storybook/react-vite'
import { WithRate } from './with-rate'

/** «12 · 33,3%»: a count with its conversion rate. A zero is just «0». */
const meta = {
  title: 'Common/Data/WithRate',
  component: WithRate,
  args: { value: 12, rate: 33.3 }
} satisfies Meta<typeof WithRate>

export default meta
type Story = StoryObj<typeof meta>

export const Rate: Story = {}
export const Zero: Story = { args: { value: 0, rate: 0 } }
export const Large: Story = { args: { value: 1250, rate: 100 } }
