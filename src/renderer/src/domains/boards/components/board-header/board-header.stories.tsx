import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOARD, NO_BOARD_ACTIONS } from '../boards.fixtures'
import { BoardHeader } from './'

const meta = {
  title: 'Domains/Boards/BoardHeader',
  component: BoardHeader,
  args: { board: BOARD, actions: NO_BOARD_ACTIONS }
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
/** A narrow header (the AI chat open, 960): the actions wrap under the name, 8px below it. */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-[760px]">
        <Story />
      </div>
    )
  ]
}
