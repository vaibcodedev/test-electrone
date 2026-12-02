import type { Meta, StoryObj } from '@storybook/react-vite'
import { ClientPaysBadge } from './client-pays-badge'

const meta = {
  title: 'Domains/Finance/ClientPaysBadge',
  component: ClientPaysBadge
} satisfies Meta<typeof ClientPaysBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
