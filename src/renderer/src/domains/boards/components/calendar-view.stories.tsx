import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns'
import { withSeed } from '@/lib/story/seed'
import { CARD_DONE, CARD_FULL, CARD_OVERDUE } from './boards.fixtures'
import { CalendarView } from './calendar-view'

const month = startOfMonth(new Date())
const range = {
  from: startOfWeek(month, { weekStartsOn: 1 }).getTime(),
  to: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }).getTime(),
  boardId: 'b1'
}
const due = [CARD_FULL, CARD_OVERDUE, CARD_DONE].map((c) => ({
  ...c,
  boardTitle: 'Bloom Store',
  columnTitle: 'У роботі',
  columnIsDone: c.id === CARD_DONE.id
}))

const meta = {
  title: 'Domains/Boards/CalendarView',
  component: CalendarView,
  args: { boardId: 'b1', onOpenCard: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-150 w-250 flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CalendarView>

export default meta
type Story = StoryObj<typeof meta>

export const WithDeadlines: Story = { decorators: [withSeed([[['cards', 'due', range], due]])] }
export const NoDeadlines: Story = { decorators: [withSeed([[['cards', 'due', range], []]])] }
