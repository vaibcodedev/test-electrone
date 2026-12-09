import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOARD } from '../boards.fixtures'
import { BoardHeader } from './'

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
/** A narrow header (the AI chat open): the view switch turns into icons with tooltips, the row stays one line. */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-[760px]">
        <Story />
      </div>
    )
  ]
}
