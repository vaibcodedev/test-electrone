import type { Meta, StoryObj } from '@storybook/react-vite'
import { AddItem } from './add-item'

const meta = {
  title: 'Domains/Checklists/AddItem',
  component: AddItem,
  args: { checklistId: 'c1', section: '' }
} satisfies Meta<typeof AddItem>

export default meta
type Story = StoryObj<typeof meta>

export const NoSection: Story = {}
export const InSection: Story = { args: { section: 'Перед релізом' } }
