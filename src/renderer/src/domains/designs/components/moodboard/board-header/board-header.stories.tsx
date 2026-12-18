import { createRef, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { MoodboardDetails } from '@shared/domain/designs'
import { useBoardFields } from '../../../hooks/use-board-fields'
import { MOODBOARD_DETAILS, MOODBOARD_EMPTY } from '../../designs.fixtures'
import { BoardHeader } from './'

function Connected({ board }: { board: MoodboardDetails }): ReactElement {
  const fields = useBoardFields(board)
  return (
    <div className="w-160">
      <BoardHeader ref={createRef<HTMLElement>()} style={{}} fields={fields} tags={board.tags} />
    </div>
  )
}

const meta = {
  title: 'Domains/Designs/MoodboardHeader',
  component: Connected,
  args: { board: MOODBOARD_DETAILS }
} satisfies Meta<typeof Connected>

export default meta
type Story = StoryObj<typeof meta>

/** Always editable (saveModel 'auto'): the description is a field. */
export const Default: Story = {}
/** No description yet: «+ Опис». */
export const NearlyEmpty: Story = { args: { board: { ...MOODBOARD_EMPTY, designs: [] } } }
