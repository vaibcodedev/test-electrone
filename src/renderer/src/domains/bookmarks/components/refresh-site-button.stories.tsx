import type { Meta, StoryObj } from '@storybook/react-vite'
import { RefreshSiteButton } from './refresh-site-button'

const meta = {
  title: 'Domains/Bookmarks/RefreshSiteButton',
  component: RefreshSiteButton,
  args: { id: 'b1' }
} satisfies Meta<typeof RefreshSiteButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
