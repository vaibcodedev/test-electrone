import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { CARD_DETAILS, COLUMNS } from '../../boards.fixtures'
import { CardEditor } from './card-editor'

const meta = {
  title: 'Domains/Boards/CardEditor',
  component: CardEditor,
  args: { card: CARD_DETAILS, columns: COLUMNS, boardLink: false, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <Sheet open>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-full gap-0 p-0 sm:max-w-140"
        >
          <Story />
        </SheetContent>
      </Sheet>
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
