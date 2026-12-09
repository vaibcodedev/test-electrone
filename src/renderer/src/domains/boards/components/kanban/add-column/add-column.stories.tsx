import type { Meta, StoryObj } from '@storybook/react-vite'
import { AddColumn } from './'

const meta = {
  title: 'Domains/Boards/AddColumn',
  component: AddColumn,
  args: { onAdd: () => undefined, pending: false }
} satisfies Meta<typeof AddColumn>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
