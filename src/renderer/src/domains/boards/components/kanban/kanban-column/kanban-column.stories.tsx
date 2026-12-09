import type { ReactElement } from 'react'
import { DndContext } from '@dnd-kit/core'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CARDS, COLUMNS, NO_KANBAN_ACTIONS } from '../../boards.fixtures'
import { KanbanColumn } from './'

const byId = new Map(CARDS.map((c) => [c.id, c]))
const idsOf = (columnId: string): string[] =>
  CARDS.filter((c) => c.columnId === columnId).map((c) => c.id)

const meta = {
  title: 'Domains/Boards/KanbanColumn',
  component: KanbanColumn,
  args: {
    column: COLUMNS[1],
    columns: COLUMNS,
    cardIds: idsOf('col2'),
    cardsById: byId,
    onOpen: () => undefined,
    adding: false,
    onAddingChange: () => undefined,
    actions: NO_KANBAN_ACTIONS
  },
  decorators: [
    (Story): ReactElement => (
      <DndContext>
        <div className="flex h-130">
          <Story />
        </div>
      </DndContext>
    )
  ]
} satisfies Meta<typeof KanbanColumn>

export default meta
type Story = StoryObj<typeof meta>

export const WithCards: Story = {}
export const DoneColumn: Story = {
  args: { column: COLUMNS[3], cardIds: idsOf('col4') }
}
export const Empty: Story = { args: { cardIds: [] } }
export const AddingCard: Story = { args: { adding: true } }
/** More cards than its WIP limit: outlined, the counter in `warn`. */
export const OverLimit: Story = {
  args: { column: { ...COLUMNS[1], wipLimit: 1 } }
}
