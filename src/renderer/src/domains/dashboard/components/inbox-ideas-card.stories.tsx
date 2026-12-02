import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { INBOX_IDEAS } from '../dashboard.fixtures'
import { InboxIdeasCard } from './inbox-ideas-card'

const meta = {
  title: 'Domains/Dashboard/InboxIdeasCard',
  component: InboxIdeasCard,
  args: { ideas: INBOX_IDEAS, className: 'col-span-6' },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof InboxIdeasCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { ideas: [] } }
