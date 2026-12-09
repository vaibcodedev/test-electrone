import type { Meta, StoryObj } from '@storybook/react-vite'
import { RefreshIconsButton } from './'

const meta = {
  title: 'Domains/Bookmarks/RefreshIconsButton',
  component: RefreshIconsButton,
  args: { enabled: true }
} satisfies Meta<typeof RefreshIconsButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** «Підтягувати дані сайтів» is off: inactive, the tooltip says why. */
export const SettingOff: Story = { args: { enabled: false } }
