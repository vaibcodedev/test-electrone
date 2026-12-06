import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DndContext, DragOverlay, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { RecordMenuHost } from '@/components/common/record-menu'
import { RecordCard } from '../record-card'
import { SortableRecordCard, SortableRecordCardOverlay } from './sortable-record-card'

const TITLES: Record<string, string> = {
  a: 'Редизайн кабінету',
  b: 'Оплата хостингу',
  c: 'Підготувати реліз'
}

function Card({ id }: { id: string }): ReactElement {
  return (
    <RecordCard>
      <RecordCard.Title onOpen={() => undefined}>{TITLES[id]}</RecordCard.Title>
      <RecordCard.Meta>щойно</RecordCard.Meta>
    </RecordCard>
  )
}

function List({ disabled }: { disabled: boolean }): ReactElement {
  const [ids, setIds] = useState(['a', 'b', 'c'])
  const [active, setActive] = useState<string | null>(null)
  const end = ({ active: a, over }: DragEndEvent): void => {
    setActive(null)
    if (over && a.id !== over.id)
      setIds((list) => arrayMove(list, list.indexOf(String(a.id)), list.indexOf(String(over.id))))
  }
  return (
    <DndContext
      collisionDetection={closestCenter}
      onDragStart={(e) => setActive(String(e.active.id))}
      onDragEnd={end}
      onDragCancel={() => setActive(null)}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="flex w-64 flex-col gap-2">
          {ids.map((id) => (
            <SortableRecordCard key={id} id={id} disabled={disabled}>
              <Card id={id} />
            </SortableRecordCard>
          ))}
        </div>
      </SortableContext>
      <DragOverlay>
        {active && (
          <SortableRecordCardOverlay>
            <Card id={active} />
          </SortableRecordCardOverlay>
        )}
      </DragOverlay>
      <RecordMenuHost />
    </DndContext>
  )
}

/** Cards in a sortable list: neighbours make room, the order is the list's (try dragging). */
const meta = {
  title: 'Common/Record/SortableRecordCard',
  component: List,
  args: { disabled: false }
} satisfies Meta<typeof List>

export default meta
type Story = StoryObj<typeof meta>

export const Sortable: Story = {}
export const Disabled: Story = { args: { disabled: true } }
