import { createRef, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { MoodboardDetails } from '@shared/domain/designs'
import { useBoardFields } from '../../hooks/use-board-fields'
import { MOODBOARD_DETAILS, MOODBOARD_EMPTY } from '../designs.fixtures'
import { BoardHeader } from './board-header'

function Connected({
  board,
  editing
}: {
  board: MoodboardDetails
  editing: boolean
}): ReactElement {
  const fields = useBoardFields(board)
  return (
    <div className="w-160">
      <BoardHeader
        ref={createRef<HTMLElement>()}
        style={{}}
        fields={fields}
        editing={editing}
        tags={board.tags}
      />
    </div>
  )
}

const meta = {
  title: 'Domains/Designs/MoodboardHeader',
  component: Connected,
  args: { board: MOODBOARD_DETAILS, editing: false }
} satisfies Meta<typeof Connected>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = {}
export const Edit: Story = { args: { editing: true } }
export const NearlyEmpty: Story = { args: { board: { ...MOODBOARD_EMPTY, designs: [] } } }
