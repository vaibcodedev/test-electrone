import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DndContext } from '@dnd-kit/core'
import { RecordMenuHost } from '@/components/common/record-menu'
import { RecordCard } from '../record-card'
import { DraggableRecordCard } from './draggable-record-card'

function Card({ title }: { title: string }): ReactElement {
  return (
    <RecordCard>
      <RecordCard.Title onOpen={() => undefined}>{title}</RecordCard.Title>
      <RecordCard.Meta>щойно</RecordCard.Meta>
    </RecordCard>
  )
}

/** A card that is dropped onto columns deciding its value (a status pipeline): the card stays, a copy follows the pointer. */
const meta = {
  title: 'Common/Record/DraggableRecordCard',
  component: DraggableRecordCard,
  args: { id: 'c1', children: <Card title="Редизайн кабінету" /> },
  decorators: [
    (Story): ReactElement => (
      <DndContext>
        <div className="w-64">
          <Story />
        </div>
        <RecordMenuHost />
      </DndContext>
    )
  ]
} satisfies Meta<typeof DraggableRecordCard>

export default meta
type Story = StoryObj<typeof meta>

export const Draggable: Story = {}
export const Disabled: Story = { args: { disabled: true } }
