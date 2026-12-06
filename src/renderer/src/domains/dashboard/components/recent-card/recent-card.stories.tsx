import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RECENT } from '../../dashboard.fixtures'
import { RecentCard } from './'

const meta = {
  title: 'Domains/Dashboard/RecentCard',
  component: RecentCard,
  args: { recent: RECENT, className: 'col-span-4' },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RecentCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { recent: [] } }
