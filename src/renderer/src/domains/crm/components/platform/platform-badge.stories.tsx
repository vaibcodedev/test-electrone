import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlatformBadge } from './platform-badge'
import { PLATFORMS } from '../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Platform/PlatformBadge',
  component: PlatformBadge,
  args: { platformId: 'pl1' },
  decorators: [seeded([[['platforms', 'list'], PLATFORMS]])]
} satisfies Meta<typeof PlatformBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Upwork: Story = {}
export const Freelancehunt: Story = { args: { platformId: 'pl2' } }
export const DeletedPlatform: Story = { args: { platformId: 'gone', name: 'Старий майданчик' } }
export const Direct: Story = { args: { platformId: null } }
