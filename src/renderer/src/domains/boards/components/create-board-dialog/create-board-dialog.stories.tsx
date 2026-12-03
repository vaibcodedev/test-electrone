import type { Meta, StoryObj } from '@storybook/react-vite'
import { CreateBoardDialog } from './'

const meta = {
  title: 'Domains/Boards/CreateBoardDialog',
  component: CreateBoardDialog,
  args: { open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof CreateBoardDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
