import type { Meta, StoryObj } from '@storybook/react-vite'
import { LogsButton } from './'

const meta = {
  title: 'Domains/Guide/Blocks/LogsButton',
  component: LogsButton
} satisfies Meta<typeof LogsButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
