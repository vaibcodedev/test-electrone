import type { Meta, StoryObj } from '@storybook/react-vite'
import { DisconnectCard } from './disconnect-card'

const meta = {
  title: 'Mobile/DisconnectCard',
  component: DisconnectCard,
  args: { onDisconnect: (): void => undefined }
} satisfies Meta<typeof DisconnectCard>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
