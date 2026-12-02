import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlatformSettingsTab } from './platform-settings-tab'
import { PLATFORM, PLATFORM_NO_CREDITS } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Platform/PlatformSettingsTab',
  component: PlatformSettingsTab,
  args: { platform: PLATFORM }
} satisfies Meta<typeof PlatformSettingsTab>

export default meta
type Story = StoryObj<typeof meta>

export const Upwork: Story = {}
export const WithoutCredits: Story = { args: { platform: PLATFORM_NO_CREDITS } }
export const EmptyName: Story = { args: { platform: { ...PLATFORM, name: '' } } }
