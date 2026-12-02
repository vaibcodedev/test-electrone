import type { ReactElement } from 'react'
import { DndContext } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CARD_DONE, CARD_FULL, COLUMNS } from '../boards.fixtures'
import { SortableCard } from './sortable-card'

const meta = {
  title: 'Domains/Boards/SortableCard',
  component: SortableCard,
  args: { card: CARD_FULL, done: false, onOpen: () => undefined, columns: COLUMNS },
  decorators: [
    (Story, { args }): ReactElement => (
      <DndContext>
        <SortableContext items={[args.card.id]}>
          <div className="w-72">
            <Story />
          </div>
        </SortableContext>
      </DndContext>
    )
  ]
} satisfies Meta<typeof SortableCard>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const Done: Story = { args: { card: CARD_DONE, done: true } }
