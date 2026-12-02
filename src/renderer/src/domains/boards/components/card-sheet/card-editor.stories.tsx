import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CARD_DETAILS, COLUMNS } from '../boards.fixtures'
import { CardEditor } from './card-editor'

const meta = {
  title: 'Domains/Boards/CardEditor',
  component: CardEditor,
  args: { card: CARD_DETAILS, columns: COLUMNS, boardLink: false, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-170 w-140 overflow-hidden rounded-3xl bg-card ring-1 ring-border">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CardEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Full: Story = {}
export const WithBoardLink: Story = { args: { boardLink: true } }
export const NearlyEmpty: Story = {
  args: {
    card: {
      ...CARD_DETAILS,
      description: '',
      dueAt: null,
      repeat: null,
      priority: 'none',
      tags: [],
      checklist: [],
      checklistTotal: 0,
      checklistDone: 0
    }
  }
}
