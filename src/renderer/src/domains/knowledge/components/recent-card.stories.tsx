import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FAILED, LOADED, LOADING, RECENT } from '../knowledge.fixtures'
import { RecentCard } from './recent-card'

const meta = {
  title: 'Domains/Knowledge/RecentCard',
  component: RecentCard,
  args: { items: RECENT, query: LOADED, creating: false },
  decorators: [
    (Story): ReactElement => (
      <div className="w-lg">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RecentCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** The whole base is empty: a note can be started from here. */
export const EmptyBase: Story = { args: { items: [], onNewNote: () => undefined } }
export const Creating: Story = { args: { items: [], onNewNote: () => undefined, creating: true } }
export const Loading: Story = { args: { items: [], query: LOADING } }
export const LoadFailed: Story = { args: { items: [], query: FAILED } }
