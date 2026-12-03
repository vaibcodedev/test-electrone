import type { Meta, StoryObj } from '@storybook/react-vite'
import { LinkMetaSettingsCard } from './link-meta-settings-card'

const meta = {
  title: 'Domains/Bookmarks/LinkMetaSettingsCard',
  component: LinkMetaSettingsCard
} satisfies Meta<typeof LinkMetaSettingsCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
