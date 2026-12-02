import type { Meta, StoryObj } from '@storybook/react-vite'
import { ShortcutsTable } from './shortcuts-table'

const meta = {
  title: 'Domains/Guide/Blocks/ShortcutsTable',
  component: ShortcutsTable
} satisfies Meta<typeof ShortcutsTable>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
