import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOOKMARK } from '../bookmarks.fixtures'
import { ImageActions } from './image-actions'

const meta = {
  title: 'Domains/Bookmarks/ImageActions',
  component: ImageActions,
  args: { item: BOOKMARK }
} satisfies Meta<typeof ImageActions>

export default meta
type Story = StoryObj<typeof meta>

export const NoPicture: Story = {}
export const OwnPicture: Story = {
  args: { item: { ...BOOKMARK, imagePath: 'x/own.png', imageCustom: true } }
}
