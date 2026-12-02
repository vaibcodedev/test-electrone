import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuickAddCard } from './quick-add-card'

const meta = {
  title: 'Domains/Boards/QuickAddCard',
  component: QuickAddCard,
  args: { boardId: 'b1', columnId: 'col1', open: false, onOpenChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuickAddCard>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}
export const Open: Story = { args: { open: true } }
