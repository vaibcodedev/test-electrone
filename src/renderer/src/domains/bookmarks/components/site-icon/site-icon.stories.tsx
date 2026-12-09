import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOOKMARK, BOOKMARK_PLAIN } from '../../bookmarks.fixtures'
import { SiteIcon } from './'

const meta = {
  title: 'Domains/Bookmarks/SiteIcon',
  component: SiteIcon,
  args: { bookmark: BOOKMARK, size: 'md' }
} satisfies Meta<typeof SiteIcon>

export default meta
type Story = StoryObj<typeof meta>

const at = (url: string): typeof BOOKMARK => ({ ...BOOKMARK, url, title: url })

/** A popular service without a downloaded favicon: its built-in mark (Simple Icons) on the brand colour, no request. */
export const BuiltIn: Story = {}
/** A light brand colour (Binance yellow): a black glyph. */
export const BuiltInLight: Story = { args: { bookmark: at('https://www.binance.com/en') } }
/** A dark brand colour (GitHub): a white glyph and a hairline ring that keeps the tile visible on the dark card. */
export const BuiltInDark: Story = { args: { bookmark: BOOKMARK_PLAIN } }
/** A mid colour (Google blue): white would give 3.6:1, so the glyph is black (≥ 4.5:1 always). */
export const BuiltInMid: Story = { args: { bookmark: at('https://google.com') } }
/** A site that is not in the built-in table and has no favicon: its first letter on the host's colour. */
export const Letter: Story = { args: { bookmark: at('https://my-small-blog.example.com') } }
/**
 * The favicon file is gone (Storybook has no data folder, so a stored favicon never loads): the next layer shows,
 * the built-in mark here, the letter on an unknown host.
 */
export const FaviconMissing: Story = {
  args: { bookmark: { ...BOOKMARK, faviconPath: 'favicons/missing.png' } }
}
export const Small: Story = { args: { size: 'sm' } }
export const Large: Story = { args: { size: 'lg' } }
