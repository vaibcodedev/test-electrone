import type { Meta, StoryObj } from '@storybook/react-vite'
import { Sub } from './sub'

const meta = {
  title: 'Domains/Guide/Blocks/Sub',
  component: Sub,
  args: { children: 'Резервні копії' }
} satisfies Meta<typeof Sub>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
