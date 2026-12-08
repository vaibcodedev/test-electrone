import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { RecordMenuHost, bindMenu, defineRecordMenu } from '@/components/common/record-menu'
import type { RecordCardAccent } from '../record-card-model'
import { RecordCard } from '../record-card'
import { RecordCardFigures, type RecordCardFigure } from './record-card-figures'

const menu = bindMenu(
  defineRecordMenu<{ title: string }>({ title: (r) => r.title, useGroups: () => ({}) }),
  { title: 'Запис' }
)

const MONEY: RecordCardFigure[] = [
  { label: 'Оплачено', value: '12 400,00 USD' },
  { label: 'Чекаємо', value: '300,00 USD', more: 2, title: '300,00 USD + 150,00 EUR + 90,00 GBP' }
]
const OVERDUE: RecordCardFigure[] = [
  { label: 'Оплачено', value: '100 млн USD', title: '100 000 000,00 USD' },
  { label: 'Прострочено', value: '1 860,00 USD', tone: 'warn' }
]

function Sample({
  items,
  accent,
  archived,
  width = 'w-96'
}: {
  items: RecordCardFigure[]
  accent?: RecordCardAccent
  archived?: boolean
  width?: string
}): ReactElement {
  return (
    <div className={width}>
      <RecordCard layout="row" density="compact" accent={accent} archived={archived} menu={menu}>
        <RecordCard.Media>
          <Avatar className="size-10">
            <AvatarFallback className="bg-card text-lead font-semibold">С</AvatarFallback>
          </Avatar>
        </RecordCard.Media>
        <RecordCard.Menu />
        <RecordCard.Title onOpen={() => undefined} className="text-lead">
          Студія Північ
        </RecordCard.Title>
        <RecordCard.Description className="line-clamp-1">Україна</RecordCard.Description>
        <RecordCard.Figures items={items} empty="Проєктів ще немає" />
      </RecordCard>
    </div>
  )
}

/**
 * `RecordCard.Figures` — windows «label — value — tone» at the bottom of a card. The card doesn't count: the tile
 * passes the words and the numbers.
 */
const meta = {
  title: 'Common/Record/RecordCardFigures',
  component: RecordCardFigures,
  args: { items: MONEY },
  decorators: [
    (Story): ReactElement => (
      <>
        <Story />
        <RecordMenuHost />
      </>
    )
  ],
  render: (args): ReactElement => <Sample items={args.items} />
} satisfies Meta<typeof RecordCardFigures>

export default meta
type Story = StoryObj<typeof meta>

/** Two windows; the second hides two more currencies behind «+2» (exact list on hover). */
export const Money: Story = {}
/** «Прострочено» — the word and the warn colour; a long sum is short, the exact one in the tooltip. */
export const Overdue: Story = { args: { items: OVERDUE } }
/** Nothing to count: one window with the phrase, as tall as the others. */
export const Empty: Story = { args: { items: [] } }
/** A narrow card (below 16rem inside) puts the windows one under another. */
export const Narrow: Story = { render: (): ReactElement => <Sample items={OVERDUE} width="w-60" /> }
/** On ink, lime and an archived card: tinted windows, no status colours on ink and lime. */
export const Surfaces: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-3">
      <Sample items={OVERDUE} accent="ink" />
      <Sample items={OVERDUE} accent="lime" />
      <Sample items={OVERDUE} archived />
    </div>
  )
}
