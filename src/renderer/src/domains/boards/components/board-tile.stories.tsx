import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { boardMenu } from '../model/board-menu'
import { BOARD_SUMMARY, BOARD_SUMMARY_ARCHIVED, BOARD_SUMMARY_EMPTY } from './boards.fixtures'
import { BoardTile } from './board-tile'

const meta = {
  title: 'Domains/Boards/BoardTile',
  component: BoardTile,
  args: { board: BOARD_SUMMARY, menu: bindMenu(boardMenu, BOARD_SUMMARY) },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BoardTile>

export default meta
type Story = StoryObj<typeof meta>

export const Normal: Story = {}
export const NearlyEmpty: Story = {
  args: { board: BOARD_SUMMARY_EMPTY, menu: bindMenu(boardMenu, BOARD_SUMMARY_EMPTY) }
}
export const ArchivedLongTitle: Story = {
  args: { board: BOARD_SUMMARY_ARCHIVED, menu: bindMenu(boardMenu, BOARD_SUMMARY_ARCHIVED) }
}
