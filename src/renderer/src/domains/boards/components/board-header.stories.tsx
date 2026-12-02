import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOARD } from './boards.fixtures'
import { BoardHeader } from './board-header'

const meta = {
  title: 'Domains/Boards/BoardHeader',
  component: BoardHeader,
  args: { board: BOARD }
} satisfies Meta<typeof BoardHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Normal: Story = {}
export const Archived: Story = { args: { board: { ...BOARD, archived: true } } }
export const LongTitle: Story = {
  args: {
    board: { ...BOARD, title: 'Дуже довга назва дошки, що займає кілька рядків. '.repeat(4) }
  }
}
