import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuickAddCard } from './'

const meta = {
  title: 'Domains/Boards/QuickAddCard',
  component: QuickAddCard,
  args: {
    columnId: 'col1',
    open: false,
    onOpenChange: () => undefined,
    onCreate: () => undefined,
    pending: false
  },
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
