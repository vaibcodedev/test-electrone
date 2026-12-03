import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { RUN_DONE, RUN_EMPTY, RUN_IN_PROGRESS } from '../checklists.fixtures'
import { RunCard } from './run-card'

const meta = {
  title: 'Domains/Checklists/RunCard',
  component: RunCard,
  args: { item: RUN_IN_PROGRESS },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RunCard>

export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {}
export const Done: Story = { args: { item: RUN_DONE } }
export const NoItems: Story = { args: { item: RUN_EMPTY } }
export const LongTitle: Story = {
  args: {
    item: {
      ...RUN_IN_PROGRESS,
      title: 'Перевірка якості релізу мобільного застосунку на всіх пристроях — 25 листопада'
    }
  }
}
/** More ticks than segments: eight segments, the words say the count. */
export const ManyItems: Story = { args: { item: { ...RUN_IN_PROGRESS, done: 17, total: 40 } } }
export const Loading: Story = {
  render: (): ReactElement => <RecordCardSkeleton className="min-h-37.5" />
}
