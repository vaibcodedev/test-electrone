import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { CARD_DETAILS, COLUMNS, DETAILS } from '../boards.fixtures'
import { CardSheet } from './card-sheet'

const meta = {
  title: 'Domains/Boards/CardSheet',
  component: CardSheet,
  args: { cardId: CARD_DETAILS.id, columns: COLUMNS, onClose: () => undefined },
  decorators: [withSeed([[['cards', 'get', CARD_DETAILS.id], CARD_DETAILS]])]
} satisfies Meta<typeof CardSheet>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
/** Opened from the calendar: columns are loaded by the sheet, «Відкрити дошку» is offered. */
export const FromCalendar: Story = {
  args: { columns: undefined },
  decorators: [withSeed([[['boards', 'details', CARD_DETAILS.boardId], DETAILS]])]
}
export const NotFound: Story = { args: { cardId: 'missing' } }
export const Closed: Story = { args: { cardId: null } }
