import type { Meta, StoryObj } from '@storybook/react-vite'
import { ViewToggle } from './view-toggle'

const meta = {
  title: 'Common/Data/ViewToggle',
  component: ViewToggle,
  args: { value: 'tiles', onChange: () => undefined }
} satisfies Meta<typeof ViewToggle>

export default meta
type Story = StoryObj<typeof meta>

/** The default of text collections (Нотатки, ШІ-база, Фікси, Ідеї, Закладки). */
export const Tiles: Story = {}
export const List: Story = { args: { value: 'list' } }
