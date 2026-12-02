import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DETAILS, DETAILS_EMPTY } from '../boards.fixtures'
import { KanbanView } from './kanban-view'

const meta = {
  title: 'Domains/Boards/KanbanView',
  component: KanbanView,
  args: { details: DETAILS, onOpenCard: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-150 w-300">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof KanbanView>

export default meta
type Story = StoryObj<typeof meta>

export const WithCards: Story = {}
export const EmptyBoard: Story = { args: { details: DETAILS_EMPTY } }
