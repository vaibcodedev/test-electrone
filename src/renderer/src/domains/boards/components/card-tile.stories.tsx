import type { ReactElement } from 'react'
import { DndContext } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Card } from '@shared/domain/boards'
import {
  SortableRecordCard,
  SortableRecordCardOverlay
} from '@/components/common/record/record-card'
import { bindMenu, RecordMenuHost } from '@/components/common/record-menu'
import { cardMenu } from '../model/card-menu'
import {
  CARD_DONE,
  CARD_FULL,
  CARD_HUGE,
  CARD_OVERDUE,
  CARD_PLAIN,
  COLUMNS
} from './boards.fixtures'
import { CardTile } from './card-tile'

const open = (): void => undefined
const live = (card: Card, done = false): ReactElement => (
  <SortableRecordCard id={card.id}>
    <CardTile
      card={card}
      done={done}
      onOpen={open}
      menu={bindMenu(cardMenu, card, { onOpen: open, columns: COLUMNS })}
    />
  </SortableRecordCard>
)

const STATES: [string, ReactElement][] = [
  ['Заповнена', live(CARD_FULL)],
  ['Лише назва', live(CARD_PLAIN)],
  ['Довгий текст', live(CARD_HUGE)],
  ['Прострочено', live(CARD_OVERDUE)],
  ['Готово', live(CARD_DONE, true)],
  // The placeholder left in the column while its copy is dragged.
  [
    'Місце під час перетягування',
    <div key="placeholder" data-dragging="">
      <CardTile card={CARD_FULL} done={false} onOpen={open} />
    </div>
  ],
  [
    'Копія під курсором',
    <SortableRecordCardOverlay key="overlay">
      <CardTile card={CARD_FULL} done={false} />
    </SortableRecordCardOverlay>
  ]
]

const meta = {
  title: 'Domains/Boards/CardTile',
  decorators: [
    (Story): ReactElement => (
      <DndContext>
        <SortableContext items={[CARD_FULL, CARD_PLAIN, CARD_HUGE, CARD_OVERDUE, CARD_DONE]}>
          <Story />
          <RecordMenuHost />
        </SortableContext>
      </DndContext>
    )
  ]
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** Every state on a column's surface (the card is `accent="nested"`); Tab to a card for its focus ring. */
export const Matrix: Story = {
  render: (): ReactElement => (
    <div className="grid w-[64rem] grid-cols-3 items-start gap-3">
      {STATES.map(([name, card]) => (
        <div key={name} className="flex flex-col gap-1">
          <span className="text-meta text-muted-foreground">{name}</span>
          <div className="w-[288px] rounded-3xl bg-surface p-2.5">{card}</div>
        </div>
      ))}
    </div>
  )
}
