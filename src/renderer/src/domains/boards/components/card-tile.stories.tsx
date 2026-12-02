import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CARD_DONE, CARD_FULL, CARD_HUGE, CARD_OVERDUE, CARD_PLAIN } from './boards.fixtures'
import { CardTile } from './card-tile'

const meta = {
  title: 'Domains/Boards/CardTile',
  component: CardTile,
  args: { card: CARD_FULL, done: false },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CardTile>

export default meta
type Story = StoryObj<typeof meta>

export const Full: Story = {}
export const Plain: Story = { args: { card: CARD_PLAIN } }
export const Overdue: Story = { args: { card: CARD_OVERDUE } }
export const Done: Story = { args: { card: CARD_DONE, done: true } }
export const Huge: Story = { args: { card: CARD_HUGE } }
export const Dragging: Story = { args: { dragging: true } }
export const DragOverlay: Story = { args: { overlay: true } }
