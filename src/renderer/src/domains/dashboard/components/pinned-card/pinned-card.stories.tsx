import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MANY_PINNED, PINNED } from '../../dashboard.fixtures'
import { PinnedCard } from './'

const meta = {
  title: 'Domains/Dashboard/PinnedCard',
  component: PinnedCard,
  args: { pinned: PINNED, className: 'col-span-4' },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PinnedCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** More than the limit: «Ще N» unfolds the rest in place. */
export const Many: Story = { args: { pinned: MANY_PINNED } }
export const Empty: Story = { args: { pinned: [] } }
