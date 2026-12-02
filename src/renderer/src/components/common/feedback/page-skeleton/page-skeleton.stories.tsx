import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PageSkeleton } from './page-skeleton'
import { SKELETON_KINDS } from './page-skeleton-model'

const meta = {
  title: 'Common/Feedback/PageSkeleton',
  component: PageSkeleton,
  // No delay in the catalogue: the skeleton is the point of the story.
  args: { delay: 0 },
  decorators: [
    (Story): ReactElement => (
      <div className="h-[36rem] overflow-hidden">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PageSkeleton>

export default meta
type Story = StoryObj<typeof meta>

export const List: Story = { args: { kind: 'list' } }

export const ListWithFilters: Story = { args: { kind: 'list', filters: { chips: 4, tags: true } } }

export const Grid: Story = { args: { kind: 'grid' } }

export const Board: Story = { args: { kind: 'board' } }

export const Calendar: Story = { args: { kind: 'calendar' } }

export const Dashboard: Story = { args: { kind: 'dashboard' } }

export const Overview: Story = { args: { kind: 'overview' } }

export const Form: Story = { args: { kind: 'form' } }

export const Detail: Story = { args: { kind: 'detail' } }

export const Focus: Story = { args: { kind: 'focus' } }

/** Every kind a route can declare (`handle.skeleton`), compact. */
export const AllKinds: Story = {
  render: (): ReactElement => (
    <div className="grid grid-cols-3 gap-4">
      {SKELETON_KINDS.map((kind) => (
        <div key={kind} className="h-72 overflow-hidden rounded-2xl border">
          <PageSkeleton kind={kind} delay={0} />
        </div>
      ))}
    </div>
  )
}
