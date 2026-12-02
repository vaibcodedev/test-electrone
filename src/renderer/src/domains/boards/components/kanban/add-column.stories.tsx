import type { Meta, StoryObj } from '@storybook/react-vite'
import { AddColumn } from './add-column'

const meta = {
  title: 'Domains/Boards/AddColumn',
  component: AddColumn,
  args: { boardId: 'b1' }
} satisfies Meta<typeof AddColumn>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
