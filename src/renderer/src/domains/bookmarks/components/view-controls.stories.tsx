import type { Meta, StoryObj } from '@storybook/react-vite'
import { ViewControls } from './view-controls'

const meta = {
  title: 'Domains/Bookmarks/ViewControls',
  component: ViewControls,
  args: { view: 'tiles', onView: () => undefined, sort: 'new', onSort: () => undefined }
} satisfies Meta<typeof ViewControls>

export default meta
type Story = StoryObj<typeof meta>

export const Tiles: Story = {}
export const ListByOpened: Story = { args: { view: 'list', sort: 'opened' } }
