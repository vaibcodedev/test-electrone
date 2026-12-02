import type { Meta, StoryObj } from '@storybook/react-vite'
import { AiTestButton } from './ai-test-button'

const meta = {
  title: 'Domains/Settings/AiTestButton',
  component: AiTestButton,
  args: { local: false }
} satisfies Meta<typeof AiTestButton>

export default meta
type Story = StoryObj<typeof meta>

export const Cloud: Story = {}
export const Local: Story = { args: { local: true } }
