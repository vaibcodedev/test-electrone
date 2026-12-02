import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DETAILS, DETAILS_EMPTY } from './boards.fixtures'
import { ListView } from './list-view'

const meta = {
  title: 'Domains/Boards/ListView',
  component: ListView,
  args: { details: DETAILS, onOpenCard: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-150 w-225">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ListView>

export default meta
type Story = StoryObj<typeof meta>

export const WithCards: Story = {}
export const EmptyColumns: Story = { args: { details: DETAILS_EMPTY } }
