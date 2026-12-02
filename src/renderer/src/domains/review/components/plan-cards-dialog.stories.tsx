import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { BOARD, COLUMNS, PLAN, WEEK } from '../review.fixtures'
import { PlanCardsDialog } from './plan-cards-dialog'

const meta = {
  title: 'Domains/Review/PlanCardsDialog',
  component: PlanCardsDialog,
  args: { open: true, onOpenChange: () => undefined, weekStart: WEEK, plan: PLAN }
} satisfies Meta<typeof PlanCardsDialog>

export default meta
type Story = StoryObj<typeof meta>

/** No boards in the base: the button says why it is off. */
export const NoBoards: Story = {}
export const WithBoard: Story = {
  decorators: [
    seeded([
      [['boards', 'list', null], [BOARD]],
      [['boards', 'details', 'b1'], { board: BOARD, columns: COLUMNS, cards: [] }]
    ])
  ]
}
export const NoTasks: Story = { args: { plan: 'Лише текст без завдань' } }
