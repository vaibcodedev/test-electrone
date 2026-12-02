import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LIBRARY_STATUSES } from '@shared/domain/libraries'
import { StatusBadge } from './status-badge'

const meta = {
  title: 'Domains/Libraries/StatusBadge',
  component: StatusBadge,
  args: { status: 'used' }
} satisfies Meta<typeof StatusBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const AllStatuses: Story = {
  render: (): ReactElement => (
    <div className="flex flex-wrap gap-2">
      {LIBRARY_STATUSES.map((status) => (
        <StatusBadge key={status} status={status} />
      ))}
    </div>
  )
}
/** On the active ink card no status colours: the tag-like tint. */
export const OnInk: Story = {
  render: (): ReactElement => (
    <div className="flex flex-wrap gap-2 rounded-2xl bg-ink p-4">
      {LIBRARY_STATUSES.map((status) => (
        <StatusBadge key={status} status={status} onInk />
      ))}
    </div>
  )
}
