import type { Meta, StoryObj } from '@storybook/react-vite'
import { AddLinkButton } from './add-link-button'

const meta = {
  title: 'Domains/Bookmarks/AddLinkButton',
  component: AddLinkButton,
  args: { id: 'b1' }
} satisfies Meta<typeof AddLinkButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
