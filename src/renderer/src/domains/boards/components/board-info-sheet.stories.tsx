import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOARD } from './boards.fixtures'
import { BoardInfoSheet } from './board-info-sheet'

const meta = {
  title: 'Domains/Boards/BoardInfoSheet',
  component: BoardInfoSheet,
  args: { board: BOARD, open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof BoardInfoSheet>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const NoDescription: Story = { args: { board: { ...BOARD, description: '', tags: [] } } }
