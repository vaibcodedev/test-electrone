import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOOKMARK, BOOKMARK_PLAIN } from '../bookmarks.fixtures'
import { SiteIcon } from './site-icon'

const meta = {
  title: 'Domains/Bookmarks/SiteIcon',
  component: SiteIcon,
  args: { bookmark: BOOKMARK, size: 'md' }
} satisfies Meta<typeof SiteIcon>

export default meta
type Story = StoryObj<typeof meta>

/** No favicon: the site's first letter on its own colour (picked from the host). */
export const Letter: Story = {}
export const OtherHost: Story = { args: { bookmark: BOOKMARK_PLAIN } }
export const Small: Story = { args: { size: 'sm' } }
export const Large: Story = { args: { size: 'lg' } }
